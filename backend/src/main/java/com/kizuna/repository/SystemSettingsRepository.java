package com.kizuna.repository;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.kizuna.model.SystemSettings;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.concurrent.TimeUnit;

@Repository
public class SystemSettingsRepository {

    private static final Logger logger = LoggerFactory.getLogger(SystemSettingsRepository.class);
    private static final String COLLECTION = "system_config";
    private static final String DOC_ID = "settings";
    private static final long REMOTE_REFRESH_INTERVAL_MS = 15_000L;
    private static final long REMOTE_ERROR_BACKOFF_MS = 60_000L;

    private final Firestore firestore;
    private final SystemSettings current = new SystemSettings();
    private long lastRemoteSyncMs = 0L;
    private long remoteBackoffUntilMs = 0L;
    private boolean hasSyncedFromRemote = false;
    private boolean hasLocalMutation = false;

    public SystemSettingsRepository(@Autowired(required = false) Firestore firestore) {
        this.firestore = firestore;
        loadFromFirestoreIfPossible();
    }

    private void refreshFromFirestoreIfStale() {
        if (firestore == null) return;
        long now = System.currentTimeMillis();
        if (now < remoteBackoffUntilMs) return;
        if (now - lastRemoteSyncMs < REMOTE_REFRESH_INTERVAL_MS) return;
        loadFromFirestoreIfPossible();
    }

    private void loadFromFirestoreIfPossible() {
        if (firestore == null) return;
        long now = System.currentTimeMillis();
        try {
            DocumentSnapshot doc = firestore.collection(COLLECTION).document(DOC_ID).get().get(2, TimeUnit.SECONDS);
            lastRemoteSyncMs = now;
            if (doc.exists()) {
                SystemSettings remote = doc.toObject(SystemSettings.class);
                if (remote != null) {
                    long remoteMs = parseInstantMs(remote.getUpdatedAt());
                    long currentMs = parseInstantMs(current.getUpdatedAt());
                    if ((!hasLocalMutation && !hasSyncedFromRemote) || remoteMs > currentMs) {
                        copyInto(remote, current);
                        hasSyncedFromRemote = true;
                    }
                }
            }
        } catch (Exception e) {
            remoteBackoffUntilMs = now + REMOTE_ERROR_BACKOFF_MS;
            logger.debug("Skipping remote system settings load (non-fatal): {}", e.getMessage());
        }
    }

    public synchronized SystemSettings getSettings() {
        refreshFromFirestoreIfStale();
        SystemSettings copy = new SystemSettings();
        copyInto(current, copy);
        return copy;
    }

    public synchronized SystemSettings save(SystemSettings updated, String adminUsername) {
        current.setMaintenanceMode(updated.isMaintenanceMode());
        if (updated.getMaintenanceMessage() != null && !updated.getMaintenanceMessage().isBlank()) {
            current.setMaintenanceMessage(updated.getMaintenanceMessage().trim());
        }
        current.setAllowNewRegistrations(updated.isAllowNewRegistrations());
        current.setAiSenseiEnabled(updated.isAiSenseiEnabled());
        current.setUpdatedBy(adminUsername != null ? adminUsername : "admin");
        current.setUpdatedAt(nextMonotonicTimestamp());
        hasLocalMutation = true;
        lastRemoteSyncMs = System.currentTimeMillis();

        persistToFirestore("system settings");
        return getSettings();
    }

    public synchronized SystemSettings syncAiSenseiEnabled(boolean enabled, String adminUsername) {
        current.setAiSenseiEnabled(enabled);
        current.setUpdatedBy(adminUsername != null ? adminUsername : "admin");
        current.setUpdatedAt(nextMonotonicTimestamp());
        hasLocalMutation = true;
        lastRemoteSyncMs = System.currentTimeMillis();

        persistToFirestore("aiSenseiEnabled");
        return getSettings();
    }

    private void persistToFirestore(String label) {
        if (firestore == null) return;
        long now = System.currentTimeMillis();
        if (now < remoteBackoffUntilMs) return;
        try {
            firestore.collection(COLLECTION).document(DOC_ID).set(current).get(3, TimeUnit.SECONDS);
            hasSyncedFromRemote = true;
            lastRemoteSyncMs = System.currentTimeMillis();
        } catch (Exception e) {
            remoteBackoffUntilMs = now + REMOTE_ERROR_BACKOFF_MS;
            logger.warn("Firestore persist for {} skipped: {}", label, e.getMessage());
        }
    }

    private String nextMonotonicTimestamp() {
        long nowMs = System.currentTimeMillis();
        long prevMs = parseInstantMs(current.getUpdatedAt());
        return Instant.ofEpochMilli(Math.max(nowMs, prevMs + 1)).toString();
    }

    private static long parseInstantMs(String iso) {
        if (iso == null || iso.isBlank()) return 0L;
        try {
            return Instant.parse(iso.trim()).toEpochMilli();
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private static void copyInto(SystemSettings src, SystemSettings dst) {
        dst.setMaintenanceMode(src.isMaintenanceMode());
        if (src.getMaintenanceMessage() != null) dst.setMaintenanceMessage(src.getMaintenanceMessage());
        dst.setAllowNewRegistrations(src.isAllowNewRegistrations());
        dst.setAiSenseiEnabled(src.isAiSenseiEnabled());
        dst.setUpdatedBy(src.getUpdatedBy());
        dst.setUpdatedAt(src.getUpdatedAt());
    }
}
