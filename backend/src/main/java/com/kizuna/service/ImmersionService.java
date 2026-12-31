package com.kizuna.service;

import com.kizuna.model.UserSrsItem;
import com.kizuna.model.VocabularyItem;
import com.kizuna.nlp.JapaneseMorphAnalyzer;
import com.kizuna.repository.CurriculumRepository;
import com.kizuna.repository.UserSrsRepository;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Immersion i+1 analyzer (#26):
 * Tokenizes real-world Japanese text (menu, signage, packaging) via Kuromoji
 * and classifies every token against the learner's personal SRS memory state.
 */
@Service
public class ImmersionService {

    private final JapaneseMorphAnalyzer morphAnalyzer;
    private final CurriculumRepository curriculumRepository;
    private final UserSrsRepository userSrsRepository;
    private volatile Map<String, VocabularyItem> vocabBySurface;

    public ImmersionService(
            JapaneseMorphAnalyzer morphAnalyzer,
            CurriculumRepository curriculumRepository,
            UserSrsRepository userSrsRepository) {
        this.morphAnalyzer = morphAnalyzer;
        this.curriculumRepository = curriculumRepository;
        this.userSrsRepository = userSrsRepository;
    }

    private Map<String, VocabularyItem> getVocabLookup() {
        Map<String, VocabularyItem> local = vocabBySurface;
        if (local != null && !local.isEmpty()) return local;
        synchronized (this) {
            if (vocabBySurface != null && !vocabBySurface.isEmpty()) return vocabBySurface;
            Map<String, VocabularyItem> map = new HashMap<>();
            for (VocabularyItem v : curriculumRepository.getAllVocabulary()) {
                if (v.getTerm() != null && !v.getTerm().isBlank()) {
                    map.putIfAbsent(v.getTerm().trim(), v);
                }
                if (v.getReading() != null && !v.getReading().isBlank()) {
                    map.putIfAbsent(v.getReading().trim(), v);
                }
            }
            vocabBySurface = map;
            return map;
        }
    }

    public Map<String, Object> analyzeText(String text, String userId, String learnerLevel) {
        String safeText = text == null ? "" : text.trim();
        if (safeText.length() > 800) safeText = safeText.substring(0, 800);
        int userLvlRank = levelRank(learnerLevel);

        Map<String, VocabularyItem> vocabMap = getVocabLookup();
        Map<String, UserSrsItem> srsByItem = new HashMap<>();
        if (userId != null) {
            for (UserSrsItem s : userSrsRepository.findByUserId(userId)) {
                if (s.getItemId() != null) srsByItem.put(s.getItemId(), s);
            }
        }

        List<JapaneseMorphAnalyzer.MorphToken> tokens = morphAnalyzer.analyze(safeText);
        List<Map<String, Object>> annotated = new ArrayList<>(tokens.size());
        int knownCount = 0, iPlusOneCount = 0, advancedCount = 0;

        for (JapaneseMorphAnalyzer.MorphToken t : tokens) {
            boolean isFunctional = "助詞".equals(t.pos()) || "助動詞".equals(t.pos())
                    || "記号".equals(t.pos()) || "接続詞".equals(t.pos())
                    || t.surface().trim().isEmpty();

            VocabularyItem dictHit = isFunctional ? null
                    : vocabMap.getOrDefault(t.baseForm(), vocabMap.get(t.surface()));

            String bucket;
            String meaning = "";
            String level = "";
            String vocabId = "";
            String reading = t.readingHiragana();

            if (isFunctional) {
                bucket = "FUNCTIONAL";
            } else if (dictHit != null) {
                vocabId = dictHit.getId() != null ? dictHit.getId() : "";
                meaning = dictHit.getVietnameseMeaning() != null ? dictHit.getVietnameseMeaning() : "";
                level = dictHit.getLevel() != null ? dictHit.getLevel() : "N5";
                if (dictHit.getReading() != null && !dictHit.getReading().isBlank()) {
                    reading = dictHit.getReading();
                }
                UserSrsItem srs = srsByItem.get(vocabId);
                if (srs != null && srs.getRepetitionLevel() >= 1 && !srs.isFailedQueue()) {
                    bucket = "KNOWN";
                    knownCount++;
                } else {
                    int wordRank = levelRank(level);
                    if (wordRank <= userLvlRank + 1) {
                        bucket = "I_PLUS_ONE";
                        iPlusOneCount++;
                    } else {
                        bucket = "ADVANCED";
                        advancedCount++;
                    }
                }
            } else {
                bucket = "ADVANCED";
                advancedCount++;
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("surface", t.surface());
            row.put("baseForm", t.baseForm());
            row.put("pos", t.pos());
            row.put("reading", reading);
            row.put("bucket", bucket);
            row.put("vocabId", vocabId);
            row.put("level", level);
            row.put("meaningVi", meaning);
            annotated.add(row);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("learnerLevel", learnerLevel == null || learnerLevel.isBlank() ? "N5" : learnerLevel.toUpperCase(Locale.ROOT));
        out.put("tokens", annotated);
        out.put("knownCount", knownCount);
        out.put("iPlusOneCount", iPlusOneCount);
        out.put("advancedCount", advancedCount);
        return out;
    }

    public UserSrsItem saveWordToSrs(String userId, String vocabId, String surface) {
        String resolvedId = (vocabId != null && !vocabId.isBlank()) ? vocabId.trim() : "imm_" + (surface != null ? surface.hashCode() : 0);
        long nowMs = System.currentTimeMillis();
        UserSrsItem item = userSrsRepository.findByUserIdAndItemId(userId, resolvedId).orElse(null);
        if (item == null) {
            item = new UserSrsItem(userId, "VOCABULARY", resolvedId);
            item.setAlgorithm(Fsrs5Scheduler.ALGORITHM_FSRS5);
            // Queue saved word for review today without prematurely marking it as KNOWN (repetitionLevel stays 0).
            item.setRepetitionLevel(0);
            item.setFailedQueue(false);
            item.setLearningStep(0);
            item.setNextReviewDate(nowMs);
            item.setCreatedAt(nowMs);
            item.setSource("IMMERSION");
        } else {
            if (item.getCreatedAt() == null) item.setCreatedAt(nowMs);
            if (item.getSource() == null || item.getSource().isBlank()) item.setSource("IMMERSION");
            if (item.getNextReviewDate() == null) item.setNextReviewDate(nowMs);
        }

        VocabularyItem v = (vocabId != null && !vocabId.isBlank())
                ? curriculumRepository.getVocabularyById(vocabId.trim()).orElse(null)
                : null;
        if (v != null) {
            if (item.getTitle() == null || item.getTitle().isBlank()) item.setTitle(v.getTerm());
            if (item.getSubtitle() == null || item.getSubtitle().isBlank()) item.setSubtitle(v.getReading());
            if (item.getMeaningVi() == null || item.getMeaningVi().isBlank()) item.setMeaningVi(v.getVietnameseMeaning());
            if (item.getExampleJp() == null || item.getExampleJp().isBlank()) item.setExampleJp(v.getExampleSentenceJp());
            if (item.getExampleVi() == null || item.getExampleVi().isBlank()) item.setExampleVi(v.getExampleSentenceVi());
            if (item.getLevel() == null || item.getLevel().isBlank()) item.setLevel(v.getLevel());
        } else if ((item.getTitle() == null || item.getTitle().isBlank()) && surface != null && !surface.isBlank()) {
            item.setTitle(surface.trim());
        }

        return userSrsRepository.save(item);
    }

    private int levelRank(String lvl) {
        if (lvl == null) return 1;
        return switch (lvl.trim().toUpperCase(Locale.ROOT)) {
            case "N5" -> 1;
            case "N4" -> 2;
            case "N3" -> 3;
            case "N2" -> 4;
            case "N1" -> 5;
            default -> 1;
        };
    }
}
