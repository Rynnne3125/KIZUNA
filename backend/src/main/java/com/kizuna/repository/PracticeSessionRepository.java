package com.kizuna.repository;

import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.kizuna.model.PracticeSessionEntry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

@Repository
public class PracticeSessionRepository {

    public static final String COLLECTION = "user_practice_sessions";
    private static final Logger logger = LoggerFactory.getLogger(PracticeSessionRepository.class);

    private final Firestore firestore;
    private final Map<String, PracticeSessionEntry> store = new ConcurrentHashMap<>();
    private volatile boolean hydrated = false;

    @Autowired
    public PracticeSessionRepository(@Autowired(required = false) Firestore firestore) {
        this.firestore = firestore;
    }

    private void hydrateAllIfNeeded() {
        if (hydrated || firestore == null) return;
        synchronized (this) {
            if (hydrated) return;
            try {
                var future = firestore.collection(COLLECTION).limit(400).get();
                if (future != null) {
                    var snap = future.get(3, TimeUnit.SECONDS);
                    if (snap != null) {
                        for (QueryDocumentSnapshot doc : snap.getDocuments()) {
                            PracticeSessionEntry entry = doc.toObject(PracticeSessionEntry.class);
                            if (entry != null) {
                                if (entry.getId() == null || entry.getId().isBlank()) entry.setId(doc.getId());
                                store.put(entry.getId(), entry);
                            }
                        }
                    }
                }
            } catch (Exception e) {
                logger.debug("PracticeSession hydration skipped: {}", e.getMessage());
            } finally {
                hydrated = true;
            }
        }
    }

    public PracticeSessionEntry save(PracticeSessionEntry entry) {
        if (entry.getId() == null || entry.getId().isBlank()) {
            entry.setId("ps_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 6));
        }
        if (entry.getCreatedAtMs() <= 0) {
            long now = System.currentTimeMillis();
            entry.setCreatedAtMs(now);
            entry.setCreatedAt(Instant.ofEpochMilli(now).toString());
        }
        store.put(entry.getId(), entry);
        if (firestore != null) {
            try {
                firestore.collection(COLLECTION).document(entry.getId()).set(entry);
            } catch (Exception e) {
                logger.warn("PracticeSession Firestore write failed ({}): {}", entry.getId(), e.getMessage());
            }
        }
        return entry;
    }

    public Optional<PracticeSessionEntry> findById(String id) {
        if (id == null || id.isBlank()) return Optional.empty();
        hydrateAllIfNeeded();
        return Optional.ofNullable(store.get(id));
    }

    public List<PracticeSessionEntry> findByUserId(String userId, int limit) {
        hydrateAllIfNeeded();
        int cap = Math.max(1, Math.min(100, limit));
        return store.values().stream()
                .filter(e -> userId != null && userId.equals(e.getUserId()))
                .sorted(Comparator.comparingLong(PracticeSessionEntry::getCreatedAtMs).reversed())
                .limit(cap)
                .toList();
    }

    public List<PracticeSessionEntry> findAll(String skill, String userId, String search, int limit) {
        hydrateAllIfNeeded();
        String skillFilter = skill == null ? "" : skill.trim().toUpperCase(Locale.ROOT);
        String userFilter = userId == null ? "" : userId.trim();
        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        int cap = Math.max(1, Math.min(200, limit));
        return store.values().stream()
                .filter(e -> skillFilter.isEmpty() || "ALL".equals(skillFilter) || skillFilter.equalsIgnoreCase(e.getSkill()))
                .filter(e -> userFilter.isEmpty() || userFilter.equals(e.getUserId()))
                .filter(e -> q.isEmpty()
                        || safeLower(e.getUsername()).contains(q)
                        || safeLower(e.getTitle()).contains(q)
                        || safeLower(e.getRefId()).contains(q)
                        || safeLower(e.getNotes()).contains(q))
                .sorted(Comparator.comparingLong(PracticeSessionEntry::getCreatedAtMs).reversed())
                .limit(cap)
                .toList();
    }

    public boolean deleteById(String id) {
        if (id == null || id.isBlank()) return false;
        boolean existed = store.remove(id) != null;
        if (firestore != null) {
            try {
                firestore.collection(COLLECTION).document(id).delete();
                return true;
            } catch (Exception e) {
                logger.warn("PracticeSession Firestore delete failed ({}): {}", id, e.getMessage());
            }
        }
        return existed;
    }

    public Map<String, Object> buildOverview() {
        hydrateAllIfNeeded();
        Map<String, Integer> countsBySkill = new LinkedHashMap<>();
        Map<String, Integer> scoreSumsBySkill = new LinkedHashMap<>();
        Map<String, Integer> weakCounts = new HashMap<>();

        for (String s : List.of("LISTENING", "SPEAKING", "VOCAB_WRITING", "KANJI_WRITING", "ROLEPLAY")) {
            countsBySkill.put(s, 0);
            scoreSumsBySkill.put(s, 0);
        }

        for (PracticeSessionEntry e : store.values()) {
            String sk = e.getSkill() == null ? "LISTENING" : e.getSkill().toUpperCase(Locale.ROOT);
            countsBySkill.put(sk, countsBySkill.getOrDefault(sk, 0) + 1);
            scoreSumsBySkill.put(sk, scoreSumsBySkill.getOrDefault(sk, 0) + e.getScorePercent());
            if (e.getWeakItems() != null) {
                for (String w : e.getWeakItems()) {
                    if (w != null && !w.isBlank()) {
                        String key = w.trim();
                        weakCounts.put(key, weakCounts.getOrDefault(key, 0) + 1);
                    }
                }
            }
        }

        Map<String, Object> avgScores = new LinkedHashMap<>();
        for (var entry : countsBySkill.entrySet()) {
            int c = entry.getValue();
            avgScores.put(entry.getKey(), c > 0 ? Math.round((scoreSumsBySkill.getOrDefault(entry.getKey(), 0) * 1.0) / c) : 0);
        }

        List<Map<String, Object>> topWeak = weakCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(12)
                .map(en -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("item", en.getKey());
                    m.put("count", en.getValue());
                    return m;
                })
                .toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalSessions", store.size());
        out.put("countsBySkill", countsBySkill);
        out.put("avgScoreBySkill", avgScores);
        out.put("topWeakItems", topWeak);
        return out;
    }

    private String safeLower(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT);
    }
}
