package com.kizuna.repository;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.kizuna.model.SampleDialogueCacheEntry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

@Repository
public class SampleDialogueCacheRepository {

    public static final String COLLECTION = "sample_dialogue_cache";
    private static final Logger logger = LoggerFactory.getLogger(SampleDialogueCacheRepository.class);

    private final Firestore firestore;
    private final Map<String, SampleDialogueCacheEntry> store = new ConcurrentHashMap<>();
    private volatile boolean hydrated = false;

    @Autowired
    public SampleDialogueCacheRepository(@Autowired(required = false) Firestore firestore) {
        this.firestore = firestore;
    }

    public static String buildId(String milestoneId, String scenarioTitle) {
        String safeMs = (milestoneId == null ? "ms" : milestoneId.trim().replaceAll("[^a-zA-Z0-9_-]", "_"));
        String raw = (milestoneId == null ? "" : milestoneId.trim()) + "|" + (scenarioTitle == null ? "" : scenarioTitle.trim());
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            return safeMs + "__" + HexFormat.of().formatHex(digest).substring(0, 12);
        } catch (Exception e) {
            return safeMs + "__" + Integer.toHexString(raw.hashCode());
        }
    }

    private void hydrateAllIfNeeded() {
        if (hydrated || firestore == null) return;
        synchronized (this) {
            if (hydrated) return;
            try {
                var future = firestore.collection(COLLECTION).limit(300).get();
                if (future != null) {
                    var snap = future.get(3, TimeUnit.SECONDS);
                    if (snap != null) {
                        for (QueryDocumentSnapshot doc : snap.getDocuments()) {
                            SampleDialogueCacheEntry entry = doc.toObject(SampleDialogueCacheEntry.class);
                            if (entry != null) {
                                if (entry.getId() == null || entry.getId().isBlank()) entry.setId(doc.getId());
                                store.put(entry.getId(), entry);
                            }
                        }
                    }
                }
            } catch (Exception e) {
                logger.debug("SampleDialogueCache hydration skipped: {}", e.getMessage());
            } finally {
                hydrated = true;
            }
        }
    }

    public Optional<SampleDialogueCacheEntry> findById(String id) {
        if (id == null || id.isBlank()) return Optional.empty();
        SampleDialogueCacheEntry cached = store.get(id);
        if (cached != null) return Optional.of(cached);
        if (firestore != null) {
            try {
                var future = firestore.collection(COLLECTION).document(id).get();
                if (future != null) {
                    DocumentSnapshot doc = future.get(3, TimeUnit.SECONDS);
                    if (doc != null && doc.exists()) {
                        SampleDialogueCacheEntry entry = doc.toObject(SampleDialogueCacheEntry.class);
                        if (entry != null) {
                            if (entry.getId() == null || entry.getId().isBlank()) entry.setId(doc.getId());
                            store.put(entry.getId(), entry);
                            return Optional.of(entry);
                        }
                    }
                }
            } catch (Exception e) {
                logger.debug("SampleDialogueCache read skipped ({}): {}", id, e.getMessage());
            }
        }
        return Optional.empty();
    }

    public List<SampleDialogueCacheEntry> findAll(String milestoneId, String search) {
        return findAll(milestoneId, search, false);
    }

    public List<SampleDialogueCacheEntry> findAll(String milestoneId, String search, boolean exactMilestone) {
        hydrateAllIfNeeded();
        String msFilter = milestoneId == null ? "" : milestoneId.trim().toLowerCase(Locale.ROOT);
        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return store.values().stream()
                .filter(e -> msFilter.isEmpty() || (exactMilestone
                        ? safeLower(e.getMilestoneId()).equals(msFilter)
                        : safeLower(e.getMilestoneId()).contains(msFilter)))
                .filter(e -> q.isEmpty()
                        || safeLower(e.getMilestoneId()).contains(q)
                        || safeLower(e.getScenarioTitle()).contains(q)
                        || safeLower(e.getScenarioSummaryVi()).contains(q))
                .sorted(Comparator.comparingLong(SampleDialogueCacheEntry::getUpdatedAtMs).reversed())
                .toList();
    }

    public SampleDialogueCacheEntry save(SampleDialogueCacheEntry entry) {
        if (entry.getId() == null || entry.getId().isBlank()) {
            entry.setId(buildId(entry.getMilestoneId(), entry.getScenarioTitle()));
        }
        long nowMs = System.currentTimeMillis();
        entry.setUpdatedAtMs(nowMs);
        entry.setUpdatedAt(Instant.ofEpochMilli(nowMs).toString());
        store.put(entry.getId(), entry);
        if (firestore != null) {
            try {
                firestore.collection(COLLECTION).document(entry.getId()).set(entry);
            } catch (Exception e) {
                logger.warn("SampleDialogueCache Firestore write failed ({}): {}", entry.getId(), e.getMessage());
            }
        }
        return entry;
    }

    public boolean deleteById(String id) {
        if (id == null || id.isBlank()) return false;
        boolean existed = store.remove(id) != null;
        if (firestore != null) {
            try {
                firestore.collection(COLLECTION).document(id).delete();
                return true;
            } catch (Exception e) {
                logger.warn("SampleDialogueCache Firestore delete failed ({}): {}", id, e.getMessage());
            }
        }
        return existed;
    }

    public int count() {
        hydrateAllIfNeeded();
        return store.size();
    }

    private String safeLower(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT);
    }
}
