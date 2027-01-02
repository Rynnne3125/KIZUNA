package com.kizuna.service;

import com.kizuna.model.KanjiItem;
import com.kizuna.model.Milestone;
import com.kizuna.model.UserSrsItem;
import com.kizuna.model.VocabularyItem;
import com.kizuna.repository.CurriculumRepository;
import com.kizuna.repository.UserSrsRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Cognitive Knowledge Graph engine (#23):
 * Links Kanji -> Vocabulary -> Milestones (read-only over CurriculumRepository)
 * and combines dependency fan-out with FSRS-5 retrievability to recommend
 * the highest-impact 10-minute review set.
 */
@Service
public class KnowledgeGraphService {

    private static final double MS_PER_DAY = 86_400_000.0;

    private record KanjiGraphStats(
            KanjiItem kanji,
            List<VocabularyItem> linkedVocabs,
            Set<String> linkedMilestoneIds
    ) {}

    private final CurriculumRepository curriculumRepository;
    private final UserSrsRepository userSrsRepository;
    private final PracticeLabContentService labContentService;
    private volatile Map<String, KanjiGraphStats> cachedGraph;

    public KnowledgeGraphService(CurriculumRepository curriculumRepository, UserSrsRepository userSrsRepository) {
        this(curriculumRepository, userSrsRepository, null);
    }

    @Autowired
    public KnowledgeGraphService(
            CurriculumRepository curriculumRepository,
            UserSrsRepository userSrsRepository,
            @Autowired(required = false) PracticeLabContentService labContentService) {
        this.curriculumRepository = curriculumRepository;
        this.userSrsRepository = userSrsRepository;
        this.labContentService = labContentService;
    }

    private Map<String, KanjiGraphStats> getGraph() {
        Map<String, KanjiGraphStats> local = cachedGraph;
        if (local != null && !local.isEmpty()) return local;
        synchronized (this) {
            if (cachedGraph != null && !cachedGraph.isEmpty()) return cachedGraph;
            Map<String, KanjiItem> kanjiByChar = new LinkedHashMap<>();
            for (KanjiItem k : curriculumRepository.getAllKanji()) {
                if (k.getKanji() != null && k.getKanji().length() == 1) {
                    kanjiByChar.putIfAbsent(k.getKanji(), k);
                }
            }
            Map<String, List<VocabularyItem>> vocabObjects = new HashMap<>();
            Map<String, Set<String>> milestoneIds = new HashMap<>();

            for (VocabularyItem v : curriculumRepository.getAllVocabulary()) {
                String term = v.getTerm();
                if (term == null || term.isBlank()) continue;
                Set<Character> seenChars = new HashSet<>();
                for (int i = 0; i < term.length(); i++) {
                    char ch = term.charAt(i);
                    if (!seenChars.add(ch)) continue;
                    String key = String.valueOf(ch);
                    if (!kanjiByChar.containsKey(key)) continue;
                    vocabObjects.computeIfAbsent(key, x -> new ArrayList<>()).add(v);
                    if (v.getMilestoneId() != null && !v.getMilestoneId().isBlank()) {
                        milestoneIds.computeIfAbsent(key, x -> new LinkedHashSet<>()).add(v.getMilestoneId());
                    }
                }
            }
            Map<String, KanjiGraphStats> built = new LinkedHashMap<>();
            for (Map.Entry<String, KanjiItem> e : kanjiByChar.entrySet()) {
                String ch = e.getKey();
                KanjiItem k = e.getValue();
                Set<String> ms = new LinkedHashSet<>(milestoneIds.getOrDefault(ch, Set.of()));
                if (k.getMilestoneId() != null && !k.getMilestoneId().isBlank()) ms.add(k.getMilestoneId());
                List<VocabularyItem> linked = vocabObjects.getOrDefault(ch, List.of());
                built.put(ch, new KanjiGraphStats(k, linked, ms));
            }
            cachedGraph = built;
            return built;
        }
    }

    public Map<String, Object> getHighYieldPriority(String userId, int limit) {
        int clampedLimit = Math.max(3, Math.min(15, limit));
        long now = System.currentTimeMillis();
        Map<String, KanjiGraphStats> graph = getGraph();

        List<UserSrsItem> userItems = userId != null ? userSrsRepository.findByUserId(userId) : List.of();
        Map<String, UserSrsItem> srsByItemId = new HashMap<>();
        for (UserSrsItem s : userItems) {
            if (s.getItemId() != null) srsByItemId.put(s.getItemId(), s);
        }

        // Read-only overlay from Admin-curated RELATED_KANJI records (never mutates master curriculum)
        Map<String, Map<String, Object>> adminKanjiOverlay = new HashMap<>();
        if (labContentService != null) {
            for (Map<String, Object> row : labContentService.listByKind("RELATED_KANJI")) {
                String ch = String.valueOf(row.getOrDefault("kanji", "")).trim();
                if (!ch.isEmpty()) adminKanjiOverlay.put(ch, row);
            }
        }

        List<Map<String, Object>> candidates = new ArrayList<>();
        for (KanjiGraphStats stats : graph.values()) {
            KanjiItem k = stats.kanji();
            int vocabCount = stats.linkedVocabs().size();
            int milestoneCount = stats.linkedMilestoneIds().size();
            if (vocabCount == 0 && milestoneCount == 0) continue;

            UserSrsItem srs = srsByItemId.get(k.getId());
            double retrievability;
            String memoryState;
            if (srs != null) {
                if (srs.isFailedQueue()) {
                    retrievability = 0.25;
                    memoryState = "URGENT_LAPSE";
                } else if (srs.getStability() > 0 && srs.getLastReviewAt() != null) {
                    double elapsedDays = Math.max(0.0, (now - srs.getLastReviewAt()) / MS_PER_DAY);
                    retrievability = Fsrs5Scheduler.retrievability(elapsedDays, srs.getStability());
                    memoryState = retrievability < 0.75 ? "FADING" : "STABLE";
                } else {
                    retrievability = 0.65;
                    memoryState = "LEARNING";
                }
            } else {
                // Prioritize N5/N4 foundation characters slightly when user has no SRS history yet
                String lvl = k.getLevel() != null ? k.getLevel().toUpperCase(Locale.ROOT) : "N5";
                retrievability = "N5".equals(lvl) ? 0.55 : ("N4".equals(lvl) ? 0.62 : 0.75);
                memoryState = "UNSEEN";
            }

            Map<String, Object> adminOverride = adminKanjiOverlay.get(k.getKanji());
            double boost = 0.0;
            String adminNoteVi = "";
            if (adminOverride != null) {
                Object rawBoost = adminOverride.get("priorityBoost");
                if (rawBoost instanceof Number n) boost = Math.max(0.0, Math.min(100.0, n.doubleValue()));
                adminNoteVi = String.valueOf(adminOverride.getOrDefault("relationNoteVi", "")).trim();
            }

            double unlockWeight = vocabCount + (milestoneCount * 2.5);
            double impactScore = unlockWeight * (1.0 - Math.min(0.95, retrievability)) + boost;
            if (srs != null && srs.isFailedQueue()) {
                impactScore *= 1.45;
            }

            // Prioritize shorter, beginner-friendly words with clear meanings for the interactive explorer
            List<VocabularyItem> richSamples = stats.linkedVocabs().stream()
                    .filter(v -> v.getVietnameseMeaning() != null && !v.getVietnameseMeaning().isBlank())
                    .sorted(Comparator.comparingInt(v -> levelRank(v.getLevel()) * 10 + (v.getTerm() != null ? v.getTerm().length() : 9)))
                    .limit(12)
                    .toList();
            List<Map<String, String>> vocabDetails = richSamples.stream()
                    .map(v -> {
                        Map<String, String> row = new LinkedHashMap<>();
                        row.put("id", v.getId() != null ? v.getId() : "");
                        row.put("term", v.getTerm() != null ? v.getTerm() : "");
                        row.put("reading", v.getReading() != null ? v.getReading() : "");
                        row.put("sinoVietnamese", v.getSinoVietnamese() != null ? v.getSinoVietnamese() : "");
                        row.put("meaningVi", v.getVietnameseMeaning() != null ? v.getVietnameseMeaning() : "");
                        row.put("level", v.getLevel() != null ? v.getLevel() : "N5");
                        row.put("exampleJp", v.getExampleSentenceJp() != null ? v.getExampleSentenceJp() : "");
                        row.put("exampleVi", v.getExampleSentenceVi() != null ? v.getExampleSentenceVi() : "");
                        return row;
                    })
                    .toList();
            List<String> sampleTerms = vocabDetails.stream().map(m -> m.get("term")).limit(5).toList();
            String reasonVi = !adminNoteVi.isEmpty()
                    ? adminNoteVi
                    : String.format(
                            "Ôn chữ %s (%s) giúp nhớ dễ hơn %d từ vựng và %d bài học liên quan%s.",
                            k.getKanji(),
                            k.getSinoVietnamese() != null && !k.getSinoVietnamese().isBlank() ? k.getSinoVietnamese() : k.getVietnameseMeaning(),
                            vocabCount,
                            milestoneCount,
                            "URGENT_LAPSE".equals(memoryState) ? " — bạn từng quên chữ này" : ""
                    );

            List<String> milestoneTitles = stats.linkedMilestoneIds().stream()
                    .limit(4)
                    .map(id -> curriculumRepository.getMilestoneById(id).map(Milestone::getTitle).orElse(id))
                    .toList();

            Map<String, Object> node = new LinkedHashMap<>();
            node.put("itemId", k.getId());
            node.put("kanji", k.getKanji());
            node.put("sinoVietnamese", k.getSinoVietnamese() != null ? k.getSinoVietnamese() : "");
            node.put("meaningVi", k.getVietnameseMeaning() != null ? k.getVietnameseMeaning() : "");
            node.put("onyomi", k.getOnyomi() != null ? k.getOnyomi() : "");
            node.put("kunyomi", k.getKunyomi() != null ? k.getKunyomi() : "");
            node.put("level", k.getLevel() != null ? k.getLevel() : "N5");
            node.put("vocabCount", vocabCount);
            node.put("milestoneCount", milestoneCount);
            node.put("sampleVocab", sampleTerms);
            node.put("relatedVocabDetails", vocabDetails);
            node.put("milestoneTitles", milestoneTitles);
            node.put("retrievabilityPct", Math.round(retrievability * 100.0));
            node.put("memoryState", memoryState);
            node.put("impactScore", Math.round(impactScore * 10.0) / 10.0);
            node.put("reasonVi", reasonVi);
            node.put("adminCurated", adminOverride != null);
            if (!adminNoteVi.isEmpty()) node.put("adminNoteVi", adminNoteVi);
            candidates.add(node);
        }

        candidates.sort((a, b) -> Double.compare(
                ((Number) b.get("impactScore")).doubleValue(),
                ((Number) a.get("impactScore")).doubleValue()
        ));

        List<Map<String, Object>> topNodes = candidates.stream().limit(clampedLimit).toList();
        int totalVocabCovered = topNodes.stream().mapToInt(n -> ((Number) n.get("vocabCount")).intValue()).sum();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalGraphKanjiNodes", graph.size());
        out.put("totalCurriculumVocab", curriculumRepository.getAllVocabulary().size());
        out.put("trackedSrsCount", userItems.size());
        out.put("recommendedMinutes", 10);
        out.put("totalVocabCoveredByTop", totalVocabCovered);
        out.put("priorityNodes", topNodes);
        return out;
    }

    private int levelRank(String lvl) {
        if (lvl == null) return 9;
        return switch (lvl.trim().toUpperCase(Locale.ROOT)) {
            case "N5" -> 1;
            case "N4" -> 2;
            case "N3" -> 3;
            case "N2" -> 4;
            case "N1" -> 5;
            default -> 6;
        };
    }
}
