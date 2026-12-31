package com.kizuna.repository;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.kizuna.model.UserSrsItem;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Repository
public class UserSrsRepository {

    private static final Logger logger = LoggerFactory.getLogger(UserSrsRepository.class);
    private static final String COLLECTION_NAME = "user_srs_items";
    private static final long HYDRATE_TIMEOUT_SECONDS = 3;

    private final Firestore firestore;
    private final Map<String, UserSrsItem> srsStorage = new ConcurrentHashMap<>();
    private final Set<String> hydratedUsers = ConcurrentHashMap.newKeySet();

    public UserSrsRepository(@Autowired(required = false) Firestore firestore) {
        this.firestore = firestore;
    }

    /**
     * Lazy-load persisted SRS cards from Firestore after backend restart so saved/unlearned queues survive restarts.
     */
    private void hydrateUserIfNeeded(String userId) {
        if (firestore == null || userId == null || userId.isBlank()) return;
        String key = userId.trim();
        if (hydratedUsers.contains(key)) return;
        synchronized (this) {
            if (hydratedUsers.contains(key)) return;
            try {
                var queryRef = firestore.collection(COLLECTION_NAME).whereEqualTo("userId", key);
                var future = queryRef.get();
                if (future == null) return;
                var snap = future.get(HYDRATE_TIMEOUT_SECONDS, TimeUnit.SECONDS);
                if (snap != null) {
                    for (DocumentSnapshot doc : snap.getDocuments()) {
                        UserSrsItem item = doc.toObject(UserSrsItem.class);
                        if (item != null) {
                            if (item.getId() == null || item.getId().isBlank()) {
                                item.setId(doc.getId());
                            }
                            srsStorage.putIfAbsent(item.getId(), item);
                        }
                    }
                    hydratedUsers.add(key);
                }
            } catch (Exception e) {
                logger.warn("Firestore hydrate for user_srs_items skipped for user '{}': {}", key, e.getMessage());
            }
        }
    }

    public List<UserSrsItem> findDueItems(String userId, Long timestamp) {
        hydrateUserIfNeeded(userId);
        return srsStorage.values().stream()
                .filter(item -> userId.equalsIgnoreCase(item.getUserId()))
                .filter(item -> item.isFailedQueue()
                        || (item.getNextReviewDate() != null && item.getNextReviewDate() <= timestamp))
                .sorted(Comparator.comparing(item -> item.getNextReviewDate() != null ? item.getNextReviewDate() : 0L))
                .collect(Collectors.toList());
    }

    public List<UserSrsItem> findByUserId(String userId) {
        hydrateUserIfNeeded(userId);
        return srsStorage.values().stream()
                .filter(item -> userId.equalsIgnoreCase(item.getUserId()))
                .sorted(Comparator.comparing((UserSrsItem i) -> i.getCreatedAt() != null ? i.getCreatedAt() : 0L).reversed())
                .collect(Collectors.toList());
    }

    public Optional<UserSrsItem> findByUserIdAndItemId(String userId, String itemId) {
        hydrateUserIfNeeded(userId);
        String key = userId + "_" + itemId;
        return Optional.ofNullable(srsStorage.get(key));
    }

    public UserSrsItem save(UserSrsItem item) {
        if (item.getId() == null || item.getId().isBlank()) {
            item.setId(item.getUserId() + "_" + item.getItemId());
        }
        srsStorage.put(item.getId(), item);

        if (firestore != null) {
            try {
                firestore.collection(COLLECTION_NAME).document(item.getId()).set(item);
            } catch (Exception e) {
                logger.debug("Firestore persist for user_srs_items skipped: {}", e.getMessage());
            }
        }
        return item;
    }

    public boolean delete(String userId, String itemId) {
        hydrateUserIfNeeded(userId);
        String key = userId + "_" + itemId;
        UserSrsItem removed = srsStorage.remove(key);
        if (firestore != null) {
            try {
                firestore.collection(COLLECTION_NAME).document(key).delete();
            } catch (Exception e) {
                logger.debug("Firestore delete for user_srs_items skipped: {}", e.getMessage());
            }
        }
        return removed != null;
    }
}
