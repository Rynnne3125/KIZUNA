package com.kizuna.service;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.kizuna.model.CommunityArenaModels.*;
import com.kizuna.model.GrammarItem;
import com.kizuna.model.KanjiItem;
import com.kizuna.model.UserSrsItem;
import com.kizuna.model.VocabularyItem;
import com.kizuna.repository.CurriculumRepository;
import com.kizuna.repository.UserSrsRepository;
import com.kizuna.security.UserPrincipal;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/**
 * Manages whitelist-based community review sets ("Bài tập lớn") and live multiplayer review rooms.
 * Never mutates master curriculum collections; persists sets and rooms in memory with non-fatal Firestore sync.
 */
@Service
public class CommunityArenaService {

    private static final Logger logger = LoggerFactory.getLogger(CommunityArenaService.class);
    private static final String SETS_COLLECTION = "community_quiz_sets";
    private static final String ROOMS_COLLECTION = "community_quiz_rooms";
    private static final long WAITING_ROOM_TTL_MS = 30L * 60_000L; // 30 minutes idle waiting lobby
    private static final long PLAYING_ROOM_IDLE_TTL_MS = 15L * 60_000L; // 15 minutes idle playing room
    private static final int MAX_OPEN_ROOMS_SHOWN = 12;
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RNG = new SecureRandom();

    private record PoolEntry(
            String id,
            String itemType,
            String level,
            String prompt,
            String subPrompt,
            String answerLabel,
            String explanation
    ) {}

    private final CurriculumRepository curriculumRepository;
    private final UserSrsRepository userSrsRepository;
    private final Firestore firestore;

    private final Map<String, CommunityQuizSet> quizSets = new ConcurrentHashMap<>();
    private final Map<String, ArenaRoom> rooms = new ConcurrentHashMap<>();

    @Autowired
    public CommunityArenaService(
            CurriculumRepository curriculumRepository,
            UserSrsRepository userSrsRepository,
            @Autowired(required = false) Firestore firestore) {
        this.curriculumRepository = curriculumRepository;
        this.userSrsRepository = userSrsRepository;
        this.firestore = firestore;
        syncSetsFromFirestore();
        seedDefaultCommunitySetIfEmpty();
    }

    private void seedDefaultCommunitySetIfEmpty() {
        if (!quizSets.isEmpty()) return;
        // Build one starter published set purely in RAM if no Firestore sets exist yet so the UI is immediately usable.
        List<VocabularyItem> n5Vocab = curriculumRepository.getVocabularyByMilestoneId("ms_minna_b01").stream()
                .filter(v -> v.getTerm() != null && v.getVietnameseMeaning() != null && !v.getVietnameseMeaning().isBlank())
                .limit(12)
                .toList();
        List<KanjiItem> n5Kanji = curriculumRepository.getAllKanji().stream()
                .filter(k -> "N5".equalsIgnoreCase(k.getLevel()) && k.getKanji() != null
                        && k.getVietnameseMeaning() != null && !k.getVietnameseMeaning().isBlank())
                .limit(6)
                .toList();
        List<GrammarItem> n5Grammar = curriculumRepository.getGrammarByMilestoneId("ms_minna_b01").stream()
                .filter(g -> g.getPattern() != null && g.getTitleVi() != null && !g.getTitleVi().isBlank())
                .limit(4)
                .toList();

        if (n5Vocab.size() + n5Kanji.size() + n5Grammar.size() < 4) return;

        CommunityQuizSet starter = new CommunityQuizSet();
        starter.setId("arena_set_starter_n5");
        starter.setTitle("Ôn Tập Tổng Hợp N5 · Bài 1 (Khởi động cộng đồng)");
        starter.setDescription("Bộ câu hỏi mẫu được sinh từ Whitelist từ vựng, Kanji và ngữ pháp N5 nhập môn.");
        starter.setLevel("N5");
        starter.setMilestoneIds(List.of("ms_minna_b01"));
        starter.setVocabWhitelistIds(n5Vocab.stream().map(VocabularyItem::getId).filter(Objects::nonNull).toList());
        starter.setKanjiWhitelistIds(n5Kanji.stream().map(KanjiItem::getId).filter(Objects::nonNull).toList());
        starter.setGrammarWhitelistIds(n5Grammar.stream().map(GrammarItem::getId).filter(Objects::nonNull).toList());
        starter.setVocabCount(starter.getVocabWhitelistIds().size());
        starter.setKanjiCount(starter.getKanjiWhitelistIds().size());
        starter.setGrammarCount(starter.getGrammarWhitelistIds().size());
        starter.setQuestionCount(10);
        starter.setSecondsPerQuestion(20);
        starter.setPublished(true);
        starter.setCreatedBy("system");
        long now = System.currentTimeMillis();
        starter.setCreatedAt(now);
        starter.setUpdatedAt(now);
        quizSets.put(starter.getId(), starter);
    }

    public Map<String, Object> queryWhitelistOptions(String milestoneIdsCsv, String level, String query) {
        Set<String> msFilter = milestoneIdsCsv == null || milestoneIdsCsv.isBlank()
                ? Set.of()
                : Arrays.stream(milestoneIdsCsv.split(",")).map(String::trim).filter(s -> !s.isBlank()).collect(Collectors.toSet());
        String lvl = level == null ? "" : level.trim().toUpperCase(Locale.ROOT);
        String q = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);

        List<Map<String, String>> vocab = (msFilter.isEmpty()
                ? curriculumRepository.getAllVocabulary()
                : msFilter.stream().flatMap(id -> curriculumRepository.getVocabularyByMilestoneId(id).stream()).toList())
                .stream()
                .filter(v -> lvl.isEmpty() || "MIXED".equals(lvl) || "ALL".equals(lvl) || lvl.equalsIgnoreCase(v.getLevel()))
                .filter(v -> v.getId() != null && v.getTerm() != null && v.getVietnameseMeaning() != null && !v.getVietnameseMeaning().isBlank())
                .filter(v -> q.isEmpty() || containsIgnoreCase(v.getTerm(), q) || containsIgnoreCase(v.getReading(), q) || containsIgnoreCase(v.getVietnameseMeaning(), q))
                .limit(120)
                .map(v -> Map.of(
                        "id", v.getId(),
                        "milestoneId", safe(v.getMilestoneId()),
                        "level", safe(v.getLevel()),
                        "label", v.getTerm(),
                        "subLabel", safe(v.getReading()),
                        "meaning", v.getVietnameseMeaning()
                ))
                .toList();

        List<Map<String, String>> kanji = (msFilter.isEmpty()
                ? curriculumRepository.getAllKanji()
                : msFilter.stream().flatMap(id -> curriculumRepository.getKanjiByMilestoneId(id).stream()).toList())
                .stream()
                .filter(k -> lvl.isEmpty() || "MIXED".equals(lvl) || "ALL".equals(lvl) || lvl.equalsIgnoreCase(k.getLevel()))
                .filter(k -> k.getId() != null && k.getKanji() != null && k.getVietnameseMeaning() != null && !k.getVietnameseMeaning().isBlank())
                .filter(k -> q.isEmpty() || containsIgnoreCase(k.getKanji(), q) || containsIgnoreCase(k.getSinoVietnamese(), q) || containsIgnoreCase(k.getVietnameseMeaning(), q))
                .limit(120)
                .map(k -> Map.of(
                        "id", k.getId(),
                        "milestoneId", safe(k.getMilestoneId()),
                        "level", safe(k.getLevel()),
                        "label", k.getKanji(),
                        "subLabel", safe(k.getSinoVietnamese()),
                        "meaning", k.getVietnameseMeaning()
                ))
                .toList();

        List<Map<String, String>> grammar = (msFilter.isEmpty()
                ? curriculumRepository.getAllGrammar()
                : msFilter.stream().flatMap(id -> curriculumRepository.getGrammarByMilestoneId(id).stream()).toList())
                .stream()
                .filter(g -> lvl.isEmpty() || "MIXED".equals(lvl) || "ALL".equals(lvl) || lvl.equalsIgnoreCase(g.getLevel()))
                .filter(g -> g.getId() != null && g.getPattern() != null && g.getTitleVi() != null && !g.getTitleVi().isBlank())
                .filter(g -> q.isEmpty() || containsIgnoreCase(g.getPattern(), q) || containsIgnoreCase(g.getTitleVi(), q))
                .limit(100)
                .map(g -> Map.of(
                        "id", g.getId(),
                        "milestoneId", safe(g.getMilestoneId()),
                        "level", safe(g.getLevel()),
                        "label", g.getPattern(),
                        "subLabel", safe(g.getExplanation()).length() > 60 ? safe(g.getExplanation()).substring(0, 60) + "..." : safe(g.getExplanation()),
                        "meaning", g.getTitleVi()
                ))
                .toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("vocabulary", vocab);
        out.put("kanji", kanji);
        out.put("grammar", grammar);
        return out;
    }

    public List<CommunityQuizSet> listAllSets() {
        syncSetsFromFirestore();
        return quizSets.values().stream()
                .sorted(Comparator.comparing(s -> s.getUpdatedAt() != null ? s.getUpdatedAt() : 0L, Comparator.reverseOrder()))
                .toList();
    }

    public List<Map<String, Object>> listPublishedSetsWithRoomCounts() {
        syncSetsFromFirestore();
        syncRoomsFromFirestore();
        return quizSets.values().stream()
                .filter(CommunityQuizSet::isPublished)
                .sorted(Comparator.comparing(s -> s.getUpdatedAt() != null ? s.getUpdatedAt() : 0L, Comparator.reverseOrder()))
                .map(s -> {
                    long waitingRooms = rooms.values().stream()
                            .filter(r -> s.getId().equals(r.getQuizSetId()) && "WAITING".equalsIgnoreCase(r.getStatus()))
                            .count();
                    Map<String, Object> view = new LinkedHashMap<>();
                    view.put("id", s.getId());
                    view.put("title", s.getTitle());
                    view.put("description", s.getDescription());
                    view.put("level", s.getLevel());
                    view.put("questionCount", s.getQuestionCount());
                    view.put("secondsPerQuestion", s.getSecondsPerQuestion());
                    view.put("vocabCount", s.getVocabCount());
                    view.put("kanjiCount", s.getKanjiCount());
                    view.put("grammarCount", s.getGrammarCount());
                    view.put("waitingRoomsCount", waitingRooms);
                    view.put("updatedAt", s.getUpdatedAt());
                    return view;
                })
                .toList();
    }

    public CommunityQuizSet createOrUpdateSet(String existingId, CommunityQuizSet input, String adminUsername) {
        if (input.getTitle() == null || input.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tiêu đề bài tập lớn không được để trống.");
        }
        List<PoolEntry> resolvedPool = resolveWhitelistEntries(input);
        if (resolvedPool.size() < 4) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Whitelist cần tối thiểu 4 mục hợp lệ (từ vựng / kanji / ngữ pháp) để tạo 4 đáp án trắc nghiệm.");
        }

        long now = System.currentTimeMillis();
        CommunityQuizSet set = existingId != null ? quizSets.get(existingId) : null;
        if (existingId != null && set == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài tập lớn.");
        }
        if (set == null) {
            set = new CommunityQuizSet();
            set.setId("arena_set_" + now + "_" + UUID.randomUUID().toString().substring(0, 5));
            set.setCreatedAt(now);
            set.setCreatedBy(adminUsername);
        }

        set.setTitle(input.getTitle().trim());
        set.setDescription(safe(input.getDescription()).trim());
        set.setLevel(safe(input.getLevel()).isBlank() ? "MIXED" : input.getLevel().trim().toUpperCase(Locale.ROOT));
        set.setMilestoneIds(distinctList(input.getMilestoneIds()));
        set.setVocabWhitelistIds(distinctList(input.getVocabWhitelistIds()));
        set.setKanjiWhitelistIds(distinctList(input.getKanjiWhitelistIds()));
        set.setGrammarWhitelistIds(distinctList(input.getGrammarWhitelistIds()));
        set.setVocabCount((int) resolvedPool.stream().filter(p -> "VOCABULARY".equals(p.itemType())).count());
        set.setKanjiCount((int) resolvedPool.stream().filter(p -> "KANJI".equals(p.itemType())).count());
        set.setGrammarCount((int) resolvedPool.stream().filter(p -> "GRAMMAR".equals(p.itemType())).count());
        set.setQuestionCount(Math.max(4, Math.min(30, input.getQuestionCount())));
        set.setSecondsPerQuestion(Math.max(10, Math.min(60, input.getSecondsPerQuestion())));
        set.setPublished(input.isPublished());
        set.setUpdatedAt(now);

        saveSet(set);
        return set;
    }

    public void deleteSet(String setId) {
        if (quizSets.remove(setId) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài tập lớn.");
        }
        if (firestore != null) {
            try {
                firestore.collection(SETS_COLLECTION).document(setId).delete();
            } catch (Exception e) {
                logger.debug("Firestore delete for community_quiz_sets skipped: {}", e.getMessage());
            }
        }
    }

    public List<Map<String, Object>> listOpenRooms() {
        return listOpenRooms(null);
    }

    public List<Map<String, Object>> listOpenRooms(String viewerUserId) {
        syncRoomsFromFirestore();
        cleanupExpiredRooms();
        return rooms.values().stream()
                .filter(r -> !r.isSolo())
                .filter(r -> "WAITING".equalsIgnoreCase(r.getStatus()))
                .sorted(Comparator.comparing(r -> r.getCreatedAt() != null ? r.getCreatedAt() : 0L, Comparator.reverseOrder()))
                .limit(MAX_OPEN_ROOMS_SHOWN)
                .map(r -> {
                    long readyCount = r.getParticipants().values().stream().filter(ArenaParticipant::isReady).count();
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("id", r.getId());
                    row.put("roomCode", r.getRoomCode());
                    row.put("quizSetId", r.getQuizSetId());
                    row.put("quizTitle", r.getQuizTitle());
                    row.put("level", r.getLevel());
                    row.put("hostUsername", r.getHostUsername());
                    row.put("isHost", viewerUserId != null && viewerUserId.equals(r.getHostUserId()));
                    row.put("status", r.getStatus());
                    row.put("questionCount", r.getQuestionCount());
                    row.put("secondsPerQuestion", r.getSecondsPerQuestion());
                    row.put("participantCount", r.getParticipants().size());
                    row.put("readyCount", readyCount);
                    row.put("createdAt", r.getCreatedAt());
                    return row;
                })
                .toList();
    }

    private void cleanupExpiredRooms() {
        long now = System.currentTimeMillis();
        List<String> toRemove = new ArrayList<>();
        for (ArenaRoom r : rooms.values()) {
            long lastAct = r.getLastActivityAt() != null
                    ? r.getLastActivityAt()
                    : (r.getStartedAt() != null ? r.getStartedAt() : (r.getCreatedAt() != null ? r.getCreatedAt() : 0L));
            long ageMs = now - lastAct;
            if ("WAITING".equalsIgnoreCase(r.getStatus()) && ageMs > WAITING_ROOM_TTL_MS) {
                toRemove.add(r.getId());
            } else if ("PLAYING".equalsIgnoreCase(r.getStatus())) {
                long maxPlayMs = Math.max(PLAYING_ROOM_IDLE_TTL_MS,
                        (long) Math.max(1, r.getQuestionCount()) * Math.max(10, r.getSecondsPerQuestion()) * 2000L + 300_000L);
                if (ageMs > PLAYING_ROOM_IDLE_TTL_MS || (r.getStartedAt() != null && (now - r.getStartedAt()) > maxPlayMs)) {
                    if (r.isSolo()) {
                        toRemove.add(r.getId());
                    } else {
                        r.setStatus("FINISHED");
                        r.setFinishedAt(now);
                        r.setLastActivityAt(now);
                        saveRoom(r);
                    }
                }
            }
        }
        for (String id : toRemove) {
            rooms.remove(id);
            if (firestore != null) {
                try {
                    firestore.collection(ROOMS_COLLECTION).document(id).delete();
                } catch (Exception e) {
                    logger.debug("Firestore cleanup delete skipped ({}): {}", id, e.getMessage());
                }
            }
        }
    }

    public Map<String, Object> createRoom(String quizSetId, UserPrincipal creator) {
        return createRoom(quizSetId, creator, false);
    }

    public Map<String, Object> createRoom(String quizSetId, UserPrincipal creator, boolean autoStartSolo) {
        syncSetsFromFirestore();
        CommunityQuizSet set = quizSets.get(quizSetId);
        if (set == null || !set.isPublished()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài tập lớn đang mở.");
        }
        List<ArenaQuestion> questions = buildQuestions(set);
        if (questions.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bài tập lớn chưa có đủ dữ liệu Whitelist để mở phòng.");
        }

        long now = System.currentTimeMillis();
        ArenaRoom room = new ArenaRoom();
        room.setId("room_" + now + "_" + UUID.randomUUID().toString().substring(0, 5));
        room.setRoomCode(generateUniqueRoomCode());
        room.setQuizSetId(set.getId());
        room.setQuizTitle(set.getTitle());
        room.setLevel(set.getLevel());
        room.setHostUserId(creator.getId());
        room.setHostUsername(creator.getUsername());
        room.setStatus(autoStartSolo ? "PLAYING" : "WAITING");
        room.setSolo(autoStartSolo);
        room.setSecondsPerQuestion(set.getSecondsPerQuestion());
        room.setQuestionCount(questions.size());
        room.setQuestions(questions);
        room.setCreatedAt(now);
        room.setLastActivityAt(now);
        if (autoStartSolo) {
            room.setStartedAt(now);
        }

        addParticipantIfAbsent(room, creator);
        if (autoStartSolo) {
            ArenaParticipant host = room.getParticipants().get(creator.getId());
            if (host != null) host.setReady(true);
            rooms.put(room.getId(), room); // Keep solo quick-practice runs in RAM only
        } else {
            saveRoom(room);
        }
        return buildRoomSnapshot(room, creator.getId());
    }

    public Map<String, Object> finishRoom(String roomId, UserPrincipal user) {
        ArenaRoom room = requireRoom(roomId);
        synchronized (room) {
            if (!user.getId().equals(room.getHostUserId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ chủ phòng mới có quyền kết thúc sớm.");
            }
            if (!"FINISHED".equalsIgnoreCase(room.getStatus())) {
                long now = System.currentTimeMillis();
                room.setStatus("FINISHED");
                room.setFinishedAt(now);
                room.setLastActivityAt(now);
                saveRoom(room);
            }
            return buildRoomSnapshot(room, user.getId());
        }
    }

    public void closeRoom(String roomId, UserPrincipal user) {
        ArenaRoom room = requireRoom(roomId);
        synchronized (room) {
            if (!user.getId().equals(room.getHostUserId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ chủ phòng mới có quyền đóng phòng.");
            }
            rooms.remove(roomId);
            if (firestore != null) {
                try {
                    firestore.collection(ROOMS_COLLECTION).document(roomId).delete();
                } catch (Exception e) {
                    logger.debug("Firestore delete for community_quiz_rooms skipped: {}", e.getMessage());
                }
            }
        }
    }

    public Map<String, Object> joinRoom(String roomCodeOrId, UserPrincipal user) {
        syncRoomsFromFirestore();
        String normalized = safe(roomCodeOrId).trim().toUpperCase(Locale.ROOT);
        ArenaRoom room = rooms.values().stream()
                .filter(r -> normalized.equalsIgnoreCase(r.getRoomCode()) || safe(roomCodeOrId).trim().equals(r.getId()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phòng với mã " + normalized));

        synchronized (room) {
            boolean alreadyJoined = room.getParticipants().containsKey(user.getId());
            if (!alreadyJoined && !"WAITING".equalsIgnoreCase(room.getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Phòng đã bắt đầu hoặc kết thúc, không thể tham gia mới.");
            }
            if (room.getHostUserId() == null || room.getHostUserId().isBlank()) {
                room.setHostUserId(user.getId());
                room.setHostUsername(user.getUsername());
            }
            addParticipantIfAbsent(room, user);
            room.setLastActivityAt(System.currentTimeMillis());
            saveRoom(room);
            return buildRoomSnapshot(room, user.getId());
        }
    }

    public Map<String, Object> getRoomSnapshot(String roomId, String viewerUserId) {
        ArenaRoom room = requireRoom(roomId);
        synchronized (room) {
            return buildRoomSnapshot(room, viewerUserId);
        }
    }

    public Map<String, Object> toggleReady(String roomId, UserPrincipal user, Boolean explicitReady) {
        ArenaRoom room = requireRoom(roomId);
        synchronized (room) {
            if (!"WAITING".equalsIgnoreCase(room.getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Chỉ đổi trạng thái Sẵn sàng khi phòng đang chờ.");
            }
            ArenaParticipant p = room.getParticipants().get(user.getId());
            if (p == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chưa tham gia phòng này.");
            }
            boolean nextReady = explicitReady != null ? explicitReady : !p.isReady();
            p.setReady(nextReady);
            room.setLastActivityAt(System.currentTimeMillis());
            saveRoom(room);
            return buildRoomSnapshot(room, user.getId());
        }
    }

    public Map<String, Object> startRoom(String roomId, UserPrincipal user) {
        ArenaRoom room = requireRoom(roomId);
        synchronized (room) {
            if (!user.getId().equals(room.getHostUserId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ chủ phòng (người vào đầu tiên) mới có quyền bắt đầu.");
            }
            if (!"WAITING".equalsIgnoreCase(room.getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Phòng không ở trạng thái chờ.");
            }
            long unreadyOthers = room.getParticipants().values().stream()
                    .filter(p -> !p.getUserId().equals(room.getHostUserId()) && !p.isReady())
                    .count();
            if (unreadyOthers > 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Còn " + unreadyOthers + " thành viên chưa bấm Sẵn sàng.");
            }
            long now = System.currentTimeMillis();
            room.setStatus("PLAYING");
            room.setStartedAt(now);
            room.setLastActivityAt(now);
            ArenaParticipant host = room.getParticipants().get(user.getId());
            if (host != null) host.setReady(true);
            saveRoom(room);
            return buildRoomSnapshot(room, user.getId());
        }
    }

    public Map<String, Object> submitAnswer(String roomId, UserPrincipal user, String questionId, String selectedOptionId, long responseTimeMs) {
        ArenaRoom room = requireRoom(roomId);
        synchronized (room) {
            if (!"PLAYING".equalsIgnoreCase(room.getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Phòng hiện chưa bắt đầu hoặc đã kết thúc.");
            }
            ArenaParticipant p = room.getParticipants().get(user.getId());
            if (p == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có trong phòng này.");
            }
            if (p.isFinished()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Bạn đã hoàn thành toàn bộ câu hỏi.");
            }
            boolean duplicate = p.getAnswers().stream().anyMatch(a -> a.getQuestionId().equals(questionId));
            if (duplicate) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Bạn đã trả lời câu hỏi này rồi.");
            }

            ArenaQuestion q = room.getQuestions().stream()
                    .filter(item -> item.getId().equals(questionId))
                    .findFirst()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy câu hỏi."));

            boolean correct = q.getCorrectOptionId().equals(selectedOptionId);
            long clampedTime = Math.max(0, Math.min((long) room.getSecondsPerQuestion() * 1000L, responseTimeMs));
            int points = 0;
            if (correct) {
                double remainingRatio = 1.0 - (clampedTime / Math.max(1000.0, room.getSecondsPerQuestion() * 1000.0));
                int speedPoints = (int) Math.round(1000.0 * (0.5 + 0.5 * Math.max(0.0, Math.min(1.0, remainingRatio))));
                int streakBonus = Math.min(300, p.getStreak() * 100);
                points = speedPoints + streakBonus;
                p.setScore(p.getScore() + points);
                p.setCorrectCount(p.getCorrectCount() + 1);
                p.setStreak(p.getStreak() + 1);
                if (p.getStreak() > p.getBestStreak()) p.setBestStreak(p.getStreak());
            } else {
                p.setWrongCount(p.getWrongCount() + 1);
                p.setStreak(0);
            }

            String selectedLabel = q.getOptions().stream()
                    .filter(o -> o.getId().equals(selectedOptionId))
                    .map(ArenaOption::getLabel).findFirst().orElse("Hết giờ / Bỏ trống");
            String correctLabel = q.getOptions().stream()
                    .filter(o -> o.getId().equals(q.getCorrectOptionId()))
                    .map(ArenaOption::getLabel).findFirst().orElse("");

            ArenaAnswerRecord record = new ArenaAnswerRecord();
            record.setQuestionId(q.getId());
            record.setItemId(q.getItemId());
            record.setItemType(q.getItemType());
            record.setPrompt(q.getPrompt());
            record.setSelectedOptionId(selectedOptionId);
            record.setSelectedLabel(selectedLabel);
            record.setCorrectOptionId(q.getCorrectOptionId());
            record.setCorrectLabel(correctLabel);
            record.setCorrect(correct);
            record.setResponseTimeMs(clampedTime);
            record.setPointsAwarded(points);
            record.setExplanation(q.getExplanation());

            p.getAnswers().add(record);
            p.setTotalResponseTimeMs(p.getTotalResponseTimeMs() + clampedTime);
            p.setCurrentQuestionIndex(p.getAnswers().size());
            if (p.getAnswers().size() >= room.getQuestions().size()) {
                p.setFinished(true);
            }

            boolean allFinished = room.getParticipants().values().stream().allMatch(ArenaParticipant::isFinished);
            long now = System.currentTimeMillis();
            room.setLastActivityAt(now);
            if (allFinished) {
                room.setStatus("FINISHED");
                room.setFinishedAt(now);
            }
            if (room.isSolo()) {
                rooms.put(room.getId(), room);
            } else {
                saveRoom(room);
            }

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("correct", correct);
            result.put("correctOptionId", q.getCorrectOptionId());
            result.put("correctLabel", correctLabel);
            result.put("explanation", q.getExplanation());
            result.put("pointsAwarded", points);
            result.put("updatedScore", p.getScore());
            result.put("streak", p.getStreak());
            result.put("participantFinished", p.isFinished());
            result.put("roomFinished", "FINISHED".equalsIgnoreCase(room.getStatus()));
            result.put("room", buildRoomSnapshot(room, user.getId()));
            return result;
        }
    }

    public int saveMissedItemsToSrs(String roomId, UserPrincipal user) {
        ArenaRoom room = requireRoom(roomId);
        ArenaParticipant p = room.getParticipants().get(user.getId());
        if (p == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có trong phòng này.");
        }
        long now = System.currentTimeMillis();
        int saved = 0;
        for (ArenaAnswerRecord ans : p.getAnswers()) {
            if (ans.isCorrect() || ans.getItemId() == null || ans.getItemId().isBlank()) continue;
            UserSrsItem item = userSrsRepository.findByUserIdAndItemId(user.getId(), ans.getItemId())
                    .orElse(new UserSrsItem(user.getId(), ans.getItemType() != null ? ans.getItemType() : "VOCABULARY", ans.getItemId()));
            Fsrs5Scheduler.applyReview(item, 1, now);
            userSrsRepository.save(item);
            saved++;
        }
        return saved;
    }

    private List<PoolEntry> resolveWhitelistEntries(CommunityQuizSet set) {
        List<PoolEntry> entries = new ArrayList<>();
        Set<String> seenIds = new HashSet<>();

        List<String> vIds = set.getVocabWhitelistIds() != null ? set.getVocabWhitelistIds() : List.of();
        List<String> kIds = set.getKanjiWhitelistIds() != null ? set.getKanjiWhitelistIds() : List.of();
        List<String> gIds = set.getGrammarWhitelistIds() != null ? set.getGrammarWhitelistIds() : List.of();
        boolean useMilestoneFallback = vIds.isEmpty() && kIds.isEmpty() && gIds.isEmpty()
                && set.getMilestoneIds() != null && !set.getMilestoneIds().isEmpty();

        if (useMilestoneFallback) {
            for (String mId : set.getMilestoneIds()) {
                for (VocabularyItem v : curriculumRepository.getVocabularyByMilestoneId(mId)) addVocabEntry(entries, seenIds, v);
                for (KanjiItem k : curriculumRepository.getKanjiByMilestoneId(mId)) addKanjiEntry(entries, seenIds, k);
                for (GrammarItem g : curriculumRepository.getGrammarByMilestoneId(mId)) addGrammarEntry(entries, seenIds, g);
            }
        } else {
            for (String id : vIds) curriculumRepository.getVocabularyById(id).ifPresent(v -> addVocabEntry(entries, seenIds, v));
            for (String id : kIds) curriculumRepository.getKanjiById(id).ifPresent(k -> addKanjiEntry(entries, seenIds, k));
            for (String id : gIds) curriculumRepository.getGrammarById(id).ifPresent(g -> addGrammarEntry(entries, seenIds, g));
        }
        return entries;
    }

    private void addVocabEntry(List<PoolEntry> out, Set<String> seen, VocabularyItem v) {
        if (v == null || v.getId() == null || !seen.add("V:" + v.getId())) return;
        if (v.getTerm() == null || v.getTerm().isBlank() || v.getVietnameseMeaning() == null || v.getVietnameseMeaning().isBlank()) return;
        String exp = (safe(v.getReading()).isBlank() ? "" : "Cách đọc: " + v.getReading() + ". ")
                + (safe(v.getSinoVietnamese()).isBlank() ? "" : "Âm Hán Việt: " + v.getSinoVietnamese() + ". ")
                + "Nghĩa: " + v.getVietnameseMeaning();
        out.add(new PoolEntry(v.getId(), "VOCABULARY", safe(v.getLevel()), v.getTerm(), safe(v.getReading()), v.getVietnameseMeaning().trim(), exp.trim()));
    }

    private void addKanjiEntry(List<PoolEntry> out, Set<String> seen, KanjiItem k) {
        if (k == null || k.getId() == null || !seen.add("K:" + k.getId())) return;
        if (k.getKanji() == null || k.getKanji().isBlank() || k.getVietnameseMeaning() == null || k.getVietnameseMeaning().isBlank()) return;
        String answer = (!safe(k.getSinoVietnamese()).isBlank() ? k.getSinoVietnamese().trim() + " — " : "") + k.getVietnameseMeaning().trim();
        String exp = "Hán Việt: " + safe(k.getSinoVietnamese()) + " · Nghĩa: " + k.getVietnameseMeaning()
                + (safe(k.getOnyomi()).isBlank() ? "" : " · On: " + k.getOnyomi());
        out.add(new PoolEntry(k.getId(), "KANJI", safe(k.getLevel()), k.getKanji(), safe(k.getOnyomi()), answer, exp));
    }

    private void addGrammarEntry(List<PoolEntry> out, Set<String> seen, GrammarItem g) {
        if (g == null || g.getId() == null || !seen.add("G:" + g.getId())) return;
        if (g.getPattern() == null || g.getPattern().isBlank() || g.getTitleVi() == null || g.getTitleVi().isBlank()) return;
        String exp = g.getTitleVi() + (safe(g.getExplanation()).isBlank() ? "" : " — " + safe(g.getExplanation()));
        out.add(new PoolEntry(g.getId(), "GRAMMAR", safe(g.getLevel()), g.getPattern(), safe(g.getMasterExampleJp()), g.getTitleVi().trim(), exp));
    }

    private List<ArenaQuestion> buildQuestions(CommunityQuizSet set) {
        List<PoolEntry> pool = new ArrayList<>(resolveWhitelistEntries(set));
        if (pool.size() < 4) return List.of();
        Collections.shuffle(pool, RNG);

        int targetCount = Math.min(pool.size(), Math.max(4, Math.min(30, set.getQuestionCount())));
        List<ArenaQuestion> questions = new ArrayList<>(targetCount);
        for (int i = 0; i < targetCount; i++) {
            PoolEntry target = pool.get(i);
            List<String> distractors = pickDistractors(target, pool);
            List<String> labels = new ArrayList<>();
            labels.add(target.answerLabel());
            labels.addAll(distractors);
            Collections.shuffle(labels, RNG);

            List<ArenaOption> opts = new ArrayList<>(4);
            String correctOptId = "A";
            String[] keys = {"A", "B", "C", "D"};
            for (int oi = 0; oi < labels.size() && oi < 4; oi++) {
                opts.add(new ArenaOption(keys[oi], labels.get(oi)));
                if (labels.get(oi).equals(target.answerLabel())) {
                    correctOptId = keys[oi];
                }
            }

            ArenaQuestion q = new ArenaQuestion();
            q.setId("aq_" + (i + 1) + "_" + target.id());
            q.setIndex(i + 1);
            q.setItemId(target.id());
            q.setItemType(target.itemType());
            q.setPrompt(target.prompt());
            q.setSubPrompt(target.subPrompt());
            q.setOptions(opts);
            q.setCorrectOptionId(correctOptId);
            q.setExplanation(target.explanation());
            questions.add(q);
        }
        return questions;
    }

    private List<String> pickDistractors(PoolEntry target, List<PoolEntry> localPool) {
        Set<String> used = new LinkedHashSet<>();
        used.add(target.answerLabel());
        List<String> out = new ArrayList<>(3);

        List<PoolEntry> sameTypeLocal = localPool.stream()
                .filter(p -> p.itemType().equals(target.itemType()) && !used.contains(p.answerLabel()))
                .collect(Collectors.toCollection(ArrayList::new));
        Collections.shuffle(sameTypeLocal, RNG);
        for (PoolEntry p : sameTypeLocal) {
            if (out.size() >= 3) break;
            if (used.add(p.answerLabel())) out.add(p.answerLabel());
        }

        if (out.size() < 3) {
            List<PoolEntry> anyLocal = new ArrayList<>(localPool);
            Collections.shuffle(anyLocal, RNG);
            for (PoolEntry p : anyLocal) {
                if (out.size() >= 3) break;
                if (used.add(p.answerLabel())) out.add(p.answerLabel());
            }
        }

        // Fall back to same-type curriculum meanings if whitelist meanings collided
        if (out.size() < 3) {
            for (VocabularyItem v : curriculumRepository.getAllVocabulary()) {
                if (out.size() >= 3) break;
                String m = safe(v.getVietnameseMeaning()).trim();
                if (!m.isBlank() && used.add(m)) out.add(m);
            }
        }
        return out;
    }

    private Map<String, Object> buildRoomSnapshot(ArenaRoom room, String viewerUserId) {
        List<ArenaParticipant> sorted = room.getParticipants().values().stream()
                .sorted(Comparator.comparingInt(ArenaParticipant::getScore).reversed()
                        .thenComparingLong(ArenaParticipant::getTotalResponseTimeMs))
                .toList();

        List<Map<String, Object>> rankings = new ArrayList<>();
        for (int i = 0; i < sorted.size(); i++) {
            ArenaParticipant p = sorted.get(i);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("rank", i + 1);
            row.put("userId", p.getUserId());
            row.put("username", p.getUsername());
            row.put("fullName", p.getFullName());
            row.put("isHost", p.getUserId().equals(room.getHostUserId()));
            row.put("ready", p.isReady());
            row.put("score", p.getScore());
            row.put("correctCount", p.getCorrectCount());
            row.put("wrongCount", p.getWrongCount());
            row.put("streak", p.getStreak());
            row.put("bestStreak", p.getBestStreak());
            row.put("answeredCount", p.getAnswers().size());
            row.put("finished", p.isFinished());
            row.put("avgResponseTimeMs", p.getAnswers().isEmpty() ? 0 : Math.round((double) p.getTotalResponseTimeMs() / p.getAnswers().size()));
            rankings.add(row);
        }

        ArenaParticipant me = room.getParticipants().get(viewerUserId);
        Map<String, Object> currentQuestionView = null;
        if ("PLAYING".equalsIgnoreCase(room.getStatus()) && me != null && !me.isFinished()
                && me.getCurrentQuestionIndex() < room.getQuestions().size()) {
            ArenaQuestion q = room.getQuestions().get(me.getCurrentQuestionIndex());
            // Never leak correctOptionId before answer submission
            currentQuestionView = Map.of(
                    "id", q.getId(),
                    "index", q.getIndex(),
                    "total", room.getQuestions().size(),
                    "itemType", q.getItemType(),
                    "prompt", q.getPrompt(),
                    "options", q.getOptions()
            );
        }

        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("id", room.getId());
        snap.put("roomCode", room.getRoomCode());
        snap.put("quizSetId", room.getQuizSetId());
        snap.put("quizTitle", room.getQuizTitle());
        snap.put("level", room.getLevel());
        snap.put("hostUserId", room.getHostUserId());
        snap.put("hostUsername", room.getHostUsername());
        snap.put("isHost", viewerUserId != null && viewerUserId.equals(room.getHostUserId()));
        snap.put("solo", room.isSolo());
        snap.put("status", room.getStatus());
        snap.put("secondsPerQuestion", room.getSecondsPerQuestion());
        snap.put("questionCount", room.getQuestionCount());
        snap.put("participants", rankings);
        snap.put("readyCount", room.getParticipants().values().stream().filter(ArenaParticipant::isReady).count());
        snap.put("currentQuestion", currentQuestionView);
        snap.put("startedAt", room.getStartedAt());
        snap.put("finishedAt", room.getFinishedAt());

        if (me != null) {
            snap.put("me", Map.of(
                    "ready", me.isReady(),
                    "score", me.getScore(),
                    "correctCount", me.getCorrectCount(),
                    "wrongCount", me.getWrongCount(),
                    "streak", me.getStreak(),
                    "bestStreak", me.getBestStreak(),
                    "answeredCount", me.getAnswers().size(),
                    "finished", me.isFinished()
            ));
            if (me.isFinished() || "FINISHED".equalsIgnoreCase(room.getStatus())) {
                Map<String, int[]> byType = new LinkedHashMap<>();
                for (ArenaAnswerRecord a : me.getAnswers()) {
                    int[] stat = byType.computeIfAbsent(a.getItemType(), k -> new int[2]); // [correct, total]
                    if (a.isCorrect()) stat[0]++;
                    stat[1]++;
                }
                List<Map<String, Object>> categoryBreakdown = byType.entrySet().stream()
                        .map(e -> Map.<String, Object>of(
                                "itemType", e.getKey(),
                                "correct", e.getValue()[0],
                                "total", e.getValue()[1]
                        ))
                        .toList();
                List<ArenaAnswerRecord> missed = me.getAnswers().stream().filter(a -> !a.isCorrect()).toList();
                snap.put("errorAnalysis", Map.of(
                        "categoryBreakdown", categoryBreakdown,
                        "missedQuestions", missed,
                        "accuracyPct", me.getAnswers().isEmpty() ? 0 : Math.round(me.getCorrectCount() * 100.0 / me.getAnswers().size()),
                        "avgResponseTimeMs", me.getAnswers().isEmpty() ? 0 : Math.round((double) me.getTotalResponseTimeMs() / me.getAnswers().size())
                ));
            }
        }
        return snap;
    }

    private void addParticipantIfAbsent(ArenaRoom room, UserPrincipal user) {
        if (room.getParticipants().containsKey(user.getId())) return;
        ArenaParticipant p = new ArenaParticipant();
        p.setUserId(user.getId());
        p.setUsername(user.getUsername());
        p.setFullName(user.getUsername());
        p.setReady(false);
        p.setJoinedAt(System.currentTimeMillis());
        room.getParticipants().put(user.getId(), p);
    }

    private ArenaRoom requireRoom(String roomId) {
        if (rooms.containsKey(roomId)) return rooms.get(roomId);
        syncRoomsFromFirestore();
        ArenaRoom found = rooms.get(roomId);
        if (found == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phòng.");
        return found;
    }

    private String generateUniqueRoomCode() {
        for (int i = 0; i < 20; i++) {
            StringBuilder sb = new StringBuilder(6);
            for (int c = 0; c < 6; c++) sb.append(CODE_CHARS.charAt(RNG.nextInt(CODE_CHARS.length())));
            String code = sb.toString();
            if (rooms.values().stream().noneMatch(r -> code.equals(r.getRoomCode()))) return code;
        }
        return UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
    }

    private void saveSet(CommunityQuizSet set) {
        quizSets.put(set.getId(), set);
        if (firestore != null) {
            try {
                firestore.collection(SETS_COLLECTION).document(set.getId()).set(set);
            } catch (Exception e) {
                logger.debug("Firestore persist for community_quiz_sets skipped: {}", e.getMessage());
            }
        }
    }

    private void saveRoom(ArenaRoom room) {
        if (room.getLastActivityAt() == null) {
            room.setLastActivityAt(System.currentTimeMillis());
        }
        rooms.put(room.getId(), room);
        if (room.isSolo()) {
            return;
        }
        if (firestore != null) {
            try {
                firestore.collection(ROOMS_COLLECTION).document(room.getId()).set(room);
            } catch (Exception e) {
                logger.debug("Firestore persist for community_quiz_rooms skipped: {}", e.getMessage());
            }
        }
    }

    private void syncSetsFromFirestore() {
        if (firestore == null) return;
        try {
            var docs = firestore.collection(SETS_COLLECTION).limit(50).get().get(2, TimeUnit.SECONDS).getDocuments();
            for (DocumentSnapshot doc : docs) {
                CommunityQuizSet remote = doc.toObject(CommunityQuizSet.class);
                if (remote != null) {
                    if (remote.getId() == null) remote.setId(doc.getId());
                    quizSets.putIfAbsent(remote.getId(), remote);
                }
            }
        } catch (Exception e) {
            logger.debug("Firestore sync for community_quiz_sets skipped: {}", e.getMessage());
        }
    }

    private void syncRoomsFromFirestore() {
        if (firestore == null) return;
        try {
            var docs = firestore.collection(ROOMS_COLLECTION).limit(50).get().get(2, TimeUnit.SECONDS).getDocuments();
            for (DocumentSnapshot doc : docs) {
                ArenaRoom remote = doc.toObject(ArenaRoom.class);
                if (remote != null) {
                    if (remote.getId() == null) remote.setId(doc.getId());
                    rooms.putIfAbsent(remote.getId(), remote);
                }
            }
        } catch (Exception e) {
            logger.debug("Firestore sync for community_quiz_rooms skipped: {}", e.getMessage());
        }
    }

    private List<String> distinctList(List<String> input) {
        if (input == null) return new ArrayList<>();
        return input.stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isBlank()).distinct().collect(Collectors.toCollection(ArrayList::new));
    }

    private boolean containsIgnoreCase(String haystack, String needleLower) {
        return haystack != null && haystack.toLowerCase(Locale.ROOT).contains(needleLower);
    }

    private String safe(String s) {
        return s == null ? "" : s;
    }
}
