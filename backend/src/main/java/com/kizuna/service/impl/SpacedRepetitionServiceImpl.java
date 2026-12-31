package com.kizuna.service.impl;

import com.kizuna.dto.request.SrsReviewRequest;
import com.kizuna.dto.request.SrsSaveRequest;
import com.kizuna.model.GrammarItem;
import com.kizuna.model.KanjiItem;
import com.kizuna.model.LeaderboardEntry;
import com.kizuna.model.User;
import com.kizuna.model.UserSrsItem;
import com.kizuna.model.VocabularyItem;
import com.kizuna.repository.CurriculumRepository;
import com.kizuna.repository.LeaderboardRepository;
import com.kizuna.repository.UserRepository;
import com.kizuna.repository.UserSrsRepository;
import com.kizuna.service.Fsrs5Scheduler;
import com.kizuna.service.SpacedRepetitionService;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class SpacedRepetitionServiceImpl implements SpacedRepetitionService {

    private static final Set<String> VALID_ITEM_TYPES = Set.of("VOCABULARY", "GRAMMAR", "KANJI");
    private static final Set<String> VALID_SOURCES = Set.of("SAVED", "UNLEARNED", "KNOWLEDGE_GRAPH", "IMMERSION");

    private final UserSrsRepository userSrsRepository;
    private final UserRepository userRepository;
    private final LeaderboardRepository leaderboardRepository;
    private final CurriculumRepository curriculumRepository;

    public SpacedRepetitionServiceImpl(UserSrsRepository userSrsRepository,
                                       UserRepository userRepository,
                                       LeaderboardRepository leaderboardRepository,
                                       CurriculumRepository curriculumRepository) {
        this.userSrsRepository = userSrsRepository;
        this.userRepository = userRepository;
        this.leaderboardRepository = leaderboardRepository;
        this.curriculumRepository = curriculumRepository;
    }

    @Override
    public List<UserSrsItem> getDueItemsToday(String userId) {
        List<UserSrsItem> items = userSrsRepository.findDueItems(userId, System.currentTimeMillis());
        items.forEach(this::enrichFromCurriculumIfMissing);
        return items;
    }

    @Override
    public UserSrsItem saveCard(String userId, SrsSaveRequest request) {
        String itemId = request.getItemId().trim();
        String itemType = request.getItemType().trim().toUpperCase(Locale.ROOT);
        if (!VALID_ITEM_TYPES.contains(itemType)) {
            throw new IllegalArgumentException("itemType phải là VOCABULARY, GRAMMAR hoặc KANJI");
        }
        String rawSource = request.getSource() != null ? request.getSource().trim().toUpperCase(Locale.ROOT) : "SAVED";
        String source = VALID_SOURCES.contains(rawSource) ? rawSource : "SAVED";
        long nowMs = System.currentTimeMillis();

        UserSrsItem item = userSrsRepository.findByUserIdAndItemId(userId, itemId).orElse(null);
        boolean isNew = (item == null);
        if (isNew) {
            item = new UserSrsItem(userId, itemType, itemId);
            item.setAlgorithm(Fsrs5Scheduler.ALGORITHM_FSRS5);
            item.setRepetitionLevel(0);
            item.setFailedQueue(false);
            item.setLearningStep(0);
            item.setNextReviewDate(nowMs);
            item.setCreatedAt(nowMs);
            item.setSource(source);
        } else {
            item.setItemType(itemType);
            if (item.getCreatedAt() == null) item.setCreatedAt(nowMs);
            if (item.getNextReviewDate() == null) item.setNextReviewDate(nowMs);
            if ("UNLEARNED".equals(source)) {
                item.setSource("UNLEARNED");
            } else if (item.getSource() == null || item.getSource().isBlank()) {
                item.setSource(source);
            }
        }

        if ("UNLEARNED".equals(source)) {
            item.setFailedQueue(true);
            item.setFailedCount(item.getFailedCount() + 1);
            item.setNextReviewDate(nowMs);
        }

        applySnapshot(item, request);
        enrichFromCurriculumIfMissing(item);
        return userSrsRepository.save(item);
    }

    @Override
    public boolean removeCard(String userId, String itemId) {
        if (itemId == null || itemId.isBlank()) {
            return false;
        }
        return userSrsRepository.delete(userId, itemId.trim());
    }

    @Override
    public UserSrsItem reviewItem(String userId, String itemId, SrsReviewRequest request) {
        UserSrsItem item = userSrsRepository.findByUserIdAndItemId(userId, itemId)
                .orElse(new UserSrsItem(userId, "VOCABULARY", itemId));

        int q = request.getQuality(); // 0 to 5
        long nowMs = System.currentTimeMillis();
        String requestedAlgo = request.getAlgorithm() != null ? request.getAlgorithm().trim().toUpperCase() : Fsrs5Scheduler.ALGORITHM_FSRS5;

        if (Fsrs5Scheduler.ALGORITHM_SM2.equals(requestedAlgo)) {
            applySm2Review(item, q, nowMs);
        } else {
            Fsrs5Scheduler.applyReview(item, q, nowMs);
        }

        enrichFromCurriculumIfMissing(item);
        userSrsRepository.save(item);

        // Award +5 Active Points for review session
        User user = userRepository.findById(userId).orElse(null);
        if (user != null) {
            user.setActivePoints(user.getActivePoints() + 5);
            userRepository.save(user);

            LeaderboardEntry entry = leaderboardRepository.findByUserId(user.getId())
                    .orElse(new LeaderboardEntry(user.getId(), user.getFullName() != null ? user.getFullName() : user.getUsername(), user.getAvatarUrl(), user.getActivePoints(), user.getCurrentStreak()));
            entry.setActivePoints(user.getActivePoints());
            leaderboardRepository.save(entry);
        }

        return item;
    }

    private void applySm2Review(UserSrsItem item, int q, long nowMs) {
        item.setAlgorithm(Fsrs5Scheduler.ALGORITHM_SM2);
        double ef = item.getEaseFactor();
        double newEf = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
        if (newEf < 1.3) newEf = 1.3;
        item.setEaseFactor(newEf);

        int rep = item.getRepetitionLevel();
        int interval;
        if (q < 3) {
            rep = 0;
            interval = 1;
            item.setFailedCount(item.getFailedCount() + 1);
            item.setFailedQueue(true);
        } else {
            if (rep == 0) {
                interval = 1;
            } else if (rep == 1) {
                interval = 6;
            } else {
                interval = (int) Math.round(item.getIntervalDays() * newEf);
            }
            rep++;
            item.setFailedQueue(false);
        }

        item.setRepetitionLevel(rep);
        item.setIntervalDays(interval);
        item.setLastReviewAt(nowMs);
        item.setNextReviewDate(nowMs + (long) interval * 86400000L);
        item.setLastReviewQuality(q);
    }

    @Override
    public List<UserSrsItem> getAllUserItems(String userId) {
        List<UserSrsItem> items = userSrsRepository.findByUserId(userId);
        items.forEach(this::enrichFromCurriculumIfMissing);
        return items;
    }

    private void applySnapshot(UserSrsItem item, SrsSaveRequest req) {
        if (hasText(req.getTitle())) item.setTitle(req.getTitle().trim());
        if (hasText(req.getSubtitle())) item.setSubtitle(req.getSubtitle().trim());
        if (hasText(req.getMeaningVi())) item.setMeaningVi(req.getMeaningVi().trim());
        if (hasText(req.getExampleJp())) item.setExampleJp(req.getExampleJp().trim());
        if (hasText(req.getExampleVi())) item.setExampleVi(req.getExampleVi().trim());
        if (hasText(req.getLevel())) item.setLevel(req.getLevel().trim().toUpperCase(Locale.ROOT));
    }

    private void enrichFromCurriculumIfMissing(UserSrsItem item) {
        if (curriculumRepository == null || item == null || !hasText(item.getItemId())) return;
        if (hasText(item.getTitle()) && hasText(item.getMeaningVi())) return;

        String type = item.getItemType() != null ? item.getItemType().toUpperCase(Locale.ROOT) : "VOCABULARY";
        String id = item.getItemId();
        if ("KANJI".equals(type)) {
            KanjiItem k = curriculumRepository.getKanjiById(id).orElse(null);
            if (k != null) {
                if (!hasText(item.getTitle())) item.setTitle(k.getKanji());
                if (!hasText(item.getSubtitle())) item.setSubtitle(k.getSinoVietnamese());
                if (!hasText(item.getMeaningVi())) item.setMeaningVi(k.getVietnameseMeaning());
                if (!hasText(item.getLevel())) item.setLevel(k.getLevel());
            }
        } else if ("GRAMMAR".equals(type)) {
            GrammarItem g = curriculumRepository.getGrammarById(id).orElse(null);
            if (g != null) {
                if (!hasText(item.getTitle())) item.setTitle(g.getPattern());
                if (!hasText(item.getMeaningVi())) item.setMeaningVi(g.getTitleVi());
                if (!hasText(item.getExampleJp())) item.setExampleJp(g.getMasterExampleJp());
                if (!hasText(item.getExampleVi())) item.setExampleVi(g.getMasterExampleVi());
                if (!hasText(item.getLevel())) item.setLevel(g.getLevel());
            }
        } else {
            VocabularyItem v = curriculumRepository.getVocabularyById(id).orElse(null);
            if (v != null) {
                if (!hasText(item.getTitle())) item.setTitle(v.getTerm());
                if (!hasText(item.getSubtitle())) item.setSubtitle(v.getReading());
                if (!hasText(item.getMeaningVi())) item.setMeaningVi(v.getVietnameseMeaning());
                if (!hasText(item.getExampleJp())) item.setExampleJp(v.getExampleSentenceJp());
                if (!hasText(item.getExampleVi())) item.setExampleVi(v.getExampleSentenceVi());
                if (!hasText(item.getLevel())) item.setLevel(v.getLevel());
            }
        }
    }

    private static boolean hasText(String s) {
        return s != null && !s.isBlank();
    }
}
