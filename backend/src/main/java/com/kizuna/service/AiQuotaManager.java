package com.kizuna.service;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.kizuna.model.AiRuntimeConfig;
import com.kizuna.model.AiTelemetryEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Manages AI daily quotas (global + per-user, Firestore-backed), endpoint concurrency semaphores,
 * token counters, and bounded telemetry event history.
 */
public class AiQuotaManager {

    private static final Logger logger = LoggerFactory.getLogger(AiQuotaManager.class);
    private static final int MAX_EVENTS = 300;
    private static final String LOGS_COLLECTION = "ai_placement_logs";
    private static final String USAGE_COLLECTION = "ai_daily_usage";

    private final Firestore firestore;
    private final AiRuntimeConfig config;
    private final Semaphore inFlight = new Semaphore(2);
    private final Semaphore quickInFlight = new Semaphore(2);
    private final AtomicInteger rateLimitErrors429 = new AtomicInteger(0);
    private final CopyOnWriteArrayList<AiTelemetryEvent> events = new CopyOnWriteArrayList<>();

    private LocalDate budgetDate;
    private int callsToday;
    private long tokensToday;
    private final Map<String, Integer> userCallsToday = new ConcurrentHashMap<>();

    public AiQuotaManager(Firestore firestore, AiRuntimeConfig config) {
        this.firestore = firestore;
        this.config = config;
        ensureBudgetDateCurrent();
    }

    public boolean tryAcquireSlot() {
        return inFlight.tryAcquire();
    }

    public void releaseSlot() {
        inFlight.release();
    }

    public boolean tryAcquireQuickSlot() {
        return quickInFlight.tryAcquire();
    }

    public void releaseQuickSlot() {
        quickInFlight.release();
    }

    public int getQuickAvailablePermits() {
        return quickInFlight.availablePermits();
    }

    public int getActiveInFlight() {
        return Math.max(0, config.getMaxConcurrency() - inFlight.availablePermits())
                + Math.max(0, 2 - quickInFlight.availablePermits());
    }

    public synchronized void ensureBudgetDateCurrent() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        if (!today.equals(budgetDate)) {
            budgetDate = today;
            callsToday = 0;
            tokensToday = 0;
            userCallsToday.clear();
            loadGlobalDailyUsageFromFirestore(today);
        }
    }

    private void loadGlobalDailyUsageFromFirestore(LocalDate date) {
        if (firestore == null) return;
        try {
            DocumentSnapshot snap = firestore.collection(USAGE_COLLECTION)
                    .document("global_" + date)
                    .get()
                    .get(2, TimeUnit.SECONDS);
            if (snap.exists()) {
                Long persistedCalls = snap.getLong("calls");
                Long persistedTokens = snap.getLong("tokens");
                if (persistedCalls != null && persistedCalls > callsToday) {
                    callsToday = persistedCalls.intValue();
                }
                if (persistedTokens != null && persistedTokens > tokensToday) {
                    tokensToday = persistedTokens;
                }
            }
        } catch (Exception e) {
            logger.debug("Skipping global daily usage load ({}): {}", date, e.getMessage());
        }
    }

    private int loadUserDailyUsageIfAbsent(LocalDate date, String safeUserId) {
        Integer existing = userCallsToday.get(safeUserId);
        if (existing != null) return existing;
        int persisted = 0;
        if (firestore != null) {
            try {
                DocumentSnapshot snap = firestore.collection(USAGE_COLLECTION)
                        .document("user_" + date + "_" + safeUserId)
                        .get()
                        .get(2, TimeUnit.SECONDS);
                if (snap.exists()) {
                    Long calls = snap.getLong("calls");
                    if (calls != null && calls > 0) persisted = calls.intValue();
                }
            } catch (Exception e) {
                logger.debug("Skipping per-user daily usage load ({}): {}", safeUserId, e.getMessage());
            }
        }
        userCallsToday.put(safeUserId, persisted);
        return persisted;
    }

    private void persistDailyUsage(LocalDate date, String safeUserId, int globalCalls, int userCalls) {
        if (firestore == null) return;
        long now = System.currentTimeMillis();
        try {
            Map<String, Object> globalDoc = new LinkedHashMap<>();
            globalDoc.put("date", date.toString());
            globalDoc.put("calls", globalCalls);
            globalDoc.put("tokens", tokensToday);
            globalDoc.put("updatedAt", now);
            firestore.collection(USAGE_COLLECTION).document("global_" + date).set(globalDoc);
        } catch (Exception e) {
            logger.debug("Firestore persist global daily usage skipped: {}", e.getMessage());
        }
        if (safeUserId != null) {
            try {
                Map<String, Object> userDoc = new LinkedHashMap<>();
                userDoc.put("date", date.toString());
                userDoc.put("userId", safeUserId);
                userDoc.put("calls", userCalls);
                userDoc.put("updatedAt", now);
                firestore.collection(USAGE_COLLECTION).document("user_" + date + "_" + safeUserId).set(userDoc);
            } catch (Exception e) {
                logger.debug("Firestore persist per-user daily usage skipped: {}", e.getMessage());
            }
        }
    }

    public synchronized void reserveDailyCall(String userId) {
        ensureBudgetDateCurrent();
        String safeUserId = (userId != null && !userId.isBlank())
                ? userId.replaceAll("[^a-zA-Z0-9_-]", "_")
                : null;
        if (safeUserId != null && config.getPerUserDailyLimit() > 0) {
            int usedByUser = loadUserDailyUsageIfAbsent(budgetDate, safeUserId);
            if (usedByUser >= config.getPerUserDailyLimit()) {
                rateLimitErrors429.incrementAndGet();
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Per-user daily AI quota exceeded");
            }
        }
        if (callsToday >= config.getDailyLimit()) {
            rateLimitErrors429.incrementAndGet();
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Daily Gemini quota exceeded");
        }
        callsToday++;
        int nextUserCalls = 0;
        if (safeUserId != null) {
            nextUserCalls = userCallsToday.getOrDefault(safeUserId, 0) + 1;
            userCallsToday.put(safeUserId, nextUserCalls);
        }
        persistDailyUsage(budgetDate, safeUserId, callsToday, nextUserCalls);
    }

    public synchronized void recordTokens(int totalTokens) {
        if (totalTokens <= 0) return;
        ensureBudgetDateCurrent();
        tokensToday += totalTokens;
        if (firestore != null) {
            try {
                Map<String, Object> globalDoc = new LinkedHashMap<>();
                globalDoc.put("date", budgetDate.toString());
                globalDoc.put("calls", callsToday);
                globalDoc.put("tokens", tokensToday);
                globalDoc.put("updatedAt", System.currentTimeMillis());
                firestore.collection(USAGE_COLLECTION).document("global_" + budgetDate).set(globalDoc);
            } catch (Exception e) {
                logger.debug("Firestore token counter update skipped: {}", e.getMessage());
            }
        }
    }

    public void recordRateLimit429(String type, String assignedLevel) {
        rateLimitErrors429.incrementAndGet();
        recordEvent(new AiTelemetryEvent(
                "evt_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 5),
                type,
                config.getModel(),
                "N/A",
                null,
                assignedLevel,
                0,
                "RATE_LIMITED",
                429,
                System.currentTimeMillis()
        ));
    }

    public void recordEvent(AiTelemetryEvent event) {
        events.add(0, event);
        while (events.size() > MAX_EVENTS) {
            events.remove(events.size() - 1);
        }
        if (firestore != null) {
            try {
                firestore.collection(LOGS_COLLECTION).document(event.getId()).set(event);
            } catch (Exception e) {
                logger.debug("Firestore persist for ai_placement_logs skipped: {}", e.getMessage());
            }
        }
    }

    public List<AiTelemetryEvent> getRecentEvents(int limit) {
        int safe = Math.max(1, Math.min(limit, MAX_EVENTS));
        return events.stream().limit(safe).toList();
    }

    public synchronized Map<String, Object> buildSnapshot(
            boolean apiKeyConfigured,
            boolean localLlmEnabled,
            String localLlmModel,
            AiRuntimeConfig configCopy) {
        ensureBudgetDateCurrent();

        int limit = config.getDailyLimit();
        int remaining = Math.max(0, limit - callsToday);
        double usagePercent = limit > 0 ? Math.min(100.0, Math.round((callsToday * 1000.0) / limit) / 10.0) : 100.0;

        List<AiTelemetryEvent> placementEvents = events.stream()
                .filter(e -> "PLACEMENT".equalsIgnoreCase(e.getType()))
                .toList();

        long highCount = placementEvents.stream().filter(e -> "HIGH".equalsIgnoreCase(e.getConfidence())).count();
        long modCount = placementEvents.stream().filter(e -> "MODERATE".equalsIgnoreCase(e.getConfidence())).count();
        long lowCount = placementEvents.stream().filter(e -> "LOW".equalsIgnoreCase(e.getConfidence())).count();

        List<AiTelemetryEvent> successEvents = events.stream()
                .filter(e -> "SUCCESS".equalsIgnoreCase(e.getStatus()) && e.getLatencyMs() > 0)
                .toList();

        long avgLatencyMs = successEvents.isEmpty() ? 0 :
                Math.round(successEvents.stream().mapToLong(AiTelemetryEvent::getLatencyMs).average().orElse(0));
        long maxLatencyMs = successEvents.stream().mapToLong(AiTelemetryEvent::getLatencyMs).max().orElse(0);
        long minLatencyMs = successEvents.stream().mapToLong(AiTelemetryEvent::getLatencyMs).min().orElse(0);

        long totalCalls = events.size();
        long successCount = events.stream().filter(e -> "SUCCESS".equalsIgnoreCase(e.getStatus())).count();
        long fallbackCount = events.stream().filter(e -> "FALLBACK".equalsIgnoreCase(e.getStatus()) || "ERROR".equalsIgnoreCase(e.getStatus())).count();
        double successRate = totalCalls > 0 ? Math.round((successCount * 1000.0) / totalCalls) / 10.0 : 100.0;

        Map<String, Long> levelDist = new LinkedHashMap<>();
        for (String lvl : List.of("N5", "N4", "N3", "N2", "N1")) {
            levelDist.put(lvl, placementEvents.stream()
                    .filter(e -> lvl.equalsIgnoreCase(e.getAssignedLevel()))
                    .count());
        }

        Map<String, Object> confidenceDist = new LinkedHashMap<>();
        confidenceDist.put("HIGH", highCount);
        confidenceDist.put("MODERATE", modCount);
        confidenceDist.put("LOW", lowCount);

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("model", config.getModel());
        snapshot.put("advancedModel", config.getAdvancedModel());
        snapshot.put("apiKeyConfigured", apiKeyConfigured);
        snapshot.put("senseiEnabled", config.isSenseiEnabled());
        snapshot.put("localLlmEnabled", localLlmEnabled);
        snapshot.put("localLlmModel", localLlmEnabled ? localLlmModel : "");
        snapshot.put("callsToday", callsToday);
        snapshot.put("dailyLimit", limit);
        snapshot.put("perUserDailyLimit", config.getPerUserDailyLimit());
        snapshot.put("tokensToday", tokensToday);
        snapshot.put("remainingToday", remaining);
        snapshot.put("quotaUsagePercent", usagePercent);
        snapshot.put("budgetDate", budgetDate.toString());
        snapshot.put("inFlightActive", getActiveInFlight());
        snapshot.put("inFlightMax", config.getMaxConcurrency());
        snapshot.put("timeoutSeconds", config.getTimeoutSeconds());
        snapshot.put("rateLimitErrors429Count", rateLimitErrors429.get());
        snapshot.put("totalRecordedCalls", totalCalls);
        snapshot.put("totalPlacementCalls", placementEvents.size());
        snapshot.put("successCount", successCount);
        snapshot.put("fallbackOrErrorCount", fallbackCount);
        snapshot.put("successRatePercent", successRate);
        snapshot.put("averageLatencyMs", avgLatencyMs);
        snapshot.put("minLatencyMs", minLatencyMs);
        snapshot.put("maxLatencyMs", maxLatencyMs);
        snapshot.put("confidenceDistribution", confidenceDist);
        snapshot.put("levelDistribution", levelDist);
        snapshot.put("recentEvents", getRecentEvents(25));
        snapshot.put("config", configCopy);
        return snapshot;
    }
}
