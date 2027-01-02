package com.kizuna.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.*;
import com.kizuna.model.NotificationCampaign;
import com.kizuna.model.UserNotificationItem;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/**
 * Manages KIZUNA notifications via Firebase Cloud Messaging (FCM) and
 * In-App User Notification Inbox (Firestore + in-memory cache).
 * Supports IMMEDIATE, SCHEDULED, and DAILY recurring delivery for ALL or SELECTED_USERS.
 */
@Service
public class OneSignalNotificationService {

    private static final Logger logger = LoggerFactory.getLogger(OneSignalNotificationService.class);
    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");
    private static final String CAMPAIGNS_COLLECTION = "notification_campaigns";
    private static final String USER_NOTIFICATIONS_COLLECTION = "user_notifications";
    private static final String USER_NOTIFICATION_READS_COLLECTION = "user_notification_reads";
    private static final String FCM_TOKENS_COLLECTION = "user_fcm_tokens";
    private static final int MAX_STORED_READ_IDS = 500;

    private final Firestore firestore;
    private volatile String vapidKey;

    private final Map<String, NotificationCampaign> campaigns = new ConcurrentHashMap<>();
    private final Map<String, UserNotificationItem> inAppNotifications = new ConcurrentHashMap<>();
    private final Map<String, Set<String>> userReadIds = new ConcurrentHashMap<>();
    private final Map<String, DeviceTokenRecord> fcmTokens = new ConcurrentHashMap<>();

    public static class DeviceTokenRecord {
        private String id;
        private String token;
        private String userId;
        private String username;
        private String platform;
        private String updatedAt;

        public DeviceTokenRecord() {}

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getToken() { return token; }
        public void setToken(String token) { this.token = token; }
        public String getUserId() { return userId; }
        public void setUserId(String userId) { this.userId = userId; }
        public String getUsername() { return username; }
        public void setUsername(String username) { this.username = username; }
        public String getPlatform() { return platform; }
        public void setPlatform(String platform) { this.platform = platform; }
        public String getUpdatedAt() { return updatedAt; }
        public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
    }

    public OneSignalNotificationService(
            ObjectMapper objectMapper,
            @Autowired(required = false) Firestore firestore,
            @Value("${kizuna.firebase.vapid-key:}") String vapidKey) {
        this.firestore = firestore;
        this.vapidKey = cleanEnvValue(vapidKey);
        loadFromFirestoreIfPossible();
    }

    private static String cleanEnvValue(String raw) {
        if (raw == null) return "";
        String s = raw.trim();
        if (s.length() >= 2 && ((s.startsWith("\"") && s.endsWith("\"")) || (s.startsWith("'") && s.endsWith("'")))) {
            s = s.substring(1, s.length() - 1).trim();
        }
        return s;
    }

    private static String hashToken(String token) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(token.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 16; i++) {
                sb.append(String.format("%02x", digest[i]));
            }
            return "fcm_" + sb;
        } catch (Exception e) {
            return "fcm_" + Math.abs(token.hashCode());
        }
    }

    private void loadFromFirestoreIfPossible() {
        if (firestore == null) return;
        try {
            List<QueryDocumentSnapshot> campaignDocs = firestore.collection(CAMPAIGNS_COLLECTION)
                    .get().get(3, TimeUnit.SECONDS).getDocuments();
            for (QueryDocumentSnapshot doc : campaignDocs) {
                NotificationCampaign c = doc.toObject(NotificationCampaign.class);
                if (c != null) {
                    if (c.getId() == null || c.getId().isBlank()) c.setId(doc.getId());
                    campaigns.put(c.getId(), c);
                }
            }
        } catch (Exception e) {
            logger.debug("Skipping remote notification_campaigns load (non-fatal): {}", e.getMessage());
        }

        try {
            List<QueryDocumentSnapshot> itemDocs = firestore.collection(USER_NOTIFICATIONS_COLLECTION)
                    .get().get(3, TimeUnit.SECONDS).getDocuments();
            for (QueryDocumentSnapshot doc : itemDocs) {
                UserNotificationItem item = doc.toObject(UserNotificationItem.class);
                if (item != null) {
                    if (item.getId() == null || item.getId().isBlank()) item.setId(doc.getId());
                    inAppNotifications.put(item.getId(), item);
                }
            }
        } catch (Exception e) {
            logger.debug("Skipping remote user_notifications load (non-fatal): {}", e.getMessage());
        }

        try {
            List<QueryDocumentSnapshot> readDocs = firestore.collection(USER_NOTIFICATION_READS_COLLECTION)
                    .get().get(3, TimeUnit.SECONDS).getDocuments();
            for (QueryDocumentSnapshot doc : readDocs) {
                Object rawIds = doc.get("readIds");
                if (rawIds instanceof List<?> list) {
                    Set<String> ids = ConcurrentHashMap.newKeySet();
                    for (Object o : list) {
                        if (o != null && !String.valueOf(o).isBlank()) ids.add(String.valueOf(o).trim());
                    }
                    userReadIds.put(doc.getId(), ids);
                }
            }
        } catch (Exception e) {
            logger.debug("Skipping remote user_notification_reads load (non-fatal): {}", e.getMessage());
        }

        try {
            List<QueryDocumentSnapshot> tokenDocs = firestore.collection(FCM_TOKENS_COLLECTION)
                    .get().get(3, TimeUnit.SECONDS).getDocuments();
            for (QueryDocumentSnapshot doc : tokenDocs) {
                DeviceTokenRecord rec = doc.toObject(DeviceTokenRecord.class);
                if (rec != null && rec.getToken() != null && !rec.getToken().isBlank()) {
                    if (rec.getId() == null || rec.getId().isBlank()) rec.setId(doc.getId());
                    fcmTokens.put(rec.getToken(), rec);
                }
            }
        } catch (Exception e) {
            logger.debug("Skipping remote user_fcm_tokens load (non-fatal): {}", e.getMessage());
        }
    }

    private void persistCampaign(NotificationCampaign campaign) {
        if (firestore == null || campaign == null || campaign.getId() == null) return;
        try {
            firestore.collection(CAMPAIGNS_COLLECTION).document(campaign.getId())
                    .set(campaign).get(3, TimeUnit.SECONDS);
        } catch (Exception e) {
            logger.debug("Firestore persist for campaign {} skipped: {}", campaign.getId(), e.getMessage());
        }
    }

    private void deleteCampaignFromFirestore(String id) {
        if (firestore == null || id == null) return;
        try {
            firestore.collection(CAMPAIGNS_COLLECTION).document(id).delete().get(3, TimeUnit.SECONDS);
        } catch (Exception e) {
            logger.debug("Firestore delete for campaign {} skipped: {}", id, e.getMessage());
        }
    }

    // --- FCM DEVICE TOKEN MANAGEMENT ---
    public DeviceTokenRecord registerFcmToken(String userId, String username, String token, String platform) {
        if (token == null || token.trim().length() < 10) {
            throw new IllegalArgumentException("FCM device token không hợp lệ.");
        }
        String cleanToken = token.trim();
        DeviceTokenRecord record = new DeviceTokenRecord();
        record.setId(hashToken(cleanToken));
        record.setToken(cleanToken);
        record.setUserId(userId != null ? userId.trim() : "");
        record.setUsername(username != null ? username.trim() : "");
        record.setPlatform(platform != null && !platform.isBlank() ? platform.trim().toUpperCase(Locale.ROOT) : "WEB");
        record.setUpdatedAt(Instant.now().toString());

        fcmTokens.put(cleanToken, record);
        if (firestore != null) {
            try {
                firestore.collection(FCM_TOKENS_COLLECTION).document(record.getId())
                        .set(record).get(3, TimeUnit.SECONDS);
            } catch (Exception e) {
                logger.debug("Firestore persist for FCM token skipped: {}", e.getMessage());
            }
        }
        return record;
    }

    public boolean unregisterFcmToken(String token) {
        if (token == null || token.isBlank()) return false;
        String cleanToken = token.trim();
        DeviceTokenRecord removed = fcmTokens.remove(cleanToken);
        String docId = removed != null ? removed.getId() : hashToken(cleanToken);
        if (firestore != null) {
            try {
                firestore.collection(FCM_TOKENS_COLLECTION).document(docId).delete().get(3, TimeUnit.SECONDS);
            } catch (Exception e) {
                logger.debug("Firestore delete for FCM token skipped: {}", e.getMessage());
            }
        }
        return removed != null;
    }

    public int getRegisteredDeviceCount() {
        return fcmTokens.size();
    }

    public boolean isFcmReady() {
        return !FirebaseApp.getApps().isEmpty();
    }

    public Map<String, Object> getFcmPublicConfig() {
        Map<String, Object> cfg = new LinkedHashMap<>();
        cfg.put("provider", "fcm");
        cfg.put("enabled", true);
        cfg.put("vapidKey", vapidKey != null ? vapidKey : "");
        cfg.put("fcmReady", isFcmReady());
        cfg.put("registeredDevices", fcmTokens.size());
        return cfg;
    }

    public Map<String, Object> getConfigStatus() {
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("provider", "fcm");
        status.put("configured", isFcmReady());
        status.put("appId", vapidKey != null ? vapidKey : "");
        status.put("hasApiKey", isFcmReady());
        status.put("maskedApiKey", isFcmReady() ? "Firebase Admin SDK" : "");
        status.put("registeredDevices", fcmTokens.size());
        return status;
    }

    public Map<String, Object> updateRuntimeConfig(String newVapidKey, String ignoredLegacyKey) {
        if (newVapidKey != null) {
            this.vapidKey = cleanEnvValue(newVapidKey);
        }
        return getConfigStatus();
    }

    // --- IN-APP NOTIFICATION INBOX ---
    private void publishInAppNotification(NotificationCampaign campaign) {
        if (campaign == null) return;
        String nowIso = Instant.now().toString();
        UserNotificationItem item = new UserNotificationItem();
        item.setId("unotif_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 5));
        item.setCampaignId(campaign.getId());
        item.setTitle(campaign.getTitle());
        item.setMessage(campaign.getMessage());
        item.setUrl(campaign.getUrl());
        item.setDeliveryType(campaign.getDeliveryType());
        item.setAudienceType(campaign.getAudienceType());
        Set<String> expandedTargets = new LinkedHashSet<>();
        if (campaign.getRecipientUserIds() != null) {
            expandedTargets.addAll(campaign.getRecipientUserIds());
        }
        if (campaign.getRecipientLabels() != null) {
            for (String lbl : campaign.getRecipientLabels()) {
                if (lbl == null) continue;
                int open = lbl.lastIndexOf('(');
                int close = lbl.lastIndexOf(')');
                if (open >= 0 && close > open + 1) {
                    String inner = lbl.substring(open + 1, close).trim();
                    if (!inner.isEmpty()) expandedTargets.add(inner);
                }
            }
        }
        item.setRecipientUserIds(new ArrayList<>(expandedTargets));
        item.setCreatedBy(campaign.getCreatedBy());
        item.setCreatedAt(nowIso);

        inAppNotifications.put(item.getId(), item);
        if (firestore != null) {
            try {
                firestore.collection(USER_NOTIFICATIONS_COLLECTION).document(item.getId())
                        .set(item).get(3, TimeUnit.SECONDS);
            } catch (Exception e) {
                logger.debug("Firestore persist for user notification {} skipped: {}", item.getId(), e.getMessage());
            }
        }
    }

    private String sanitizeReadDocKey(String userId) {
        if (userId == null) return "";
        return userId.trim().replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    public Set<String> getReadNotificationIds(String userId) {
        String key = sanitizeReadDocKey(userId);
        if (key.isEmpty()) return Set.of();
        Set<String> cached = userReadIds.get(key);
        if (cached != null) return Collections.unmodifiableSet(new HashSet<>(cached));
        if (firestore != null) {
            try {
                var snap = firestore.collection(USER_NOTIFICATION_READS_COLLECTION).document(key)
                        .get().get(2, TimeUnit.SECONDS);
                if (snap != null && snap.exists()) {
                    Object rawIds = snap.get("readIds");
                    Set<String> loaded = ConcurrentHashMap.newKeySet();
                    if (rawIds instanceof List<?> list) {
                        for (Object o : list) {
                            if (o != null && !String.valueOf(o).isBlank()) loaded.add(String.valueOf(o).trim());
                        }
                    }
                    userReadIds.put(key, loaded);
                    return Collections.unmodifiableSet(new HashSet<>(loaded));
                }
            } catch (Exception e) {
                logger.debug("Firestore read for user_notification_reads {} skipped: {}", key, e.getMessage());
            }
        }
        return Set.of();
    }

    public Set<String> markNotificationsRead(String userId, Collection<String> notificationIds) {
        String key = sanitizeReadDocKey(userId);
        if (key.isEmpty()) return Set.of();

        Set<String> existing = userReadIds.computeIfAbsent(key, k -> {
            Set<String> seed = ConcurrentHashMap.newKeySet();
            if (firestore != null) {
                try {
                    var snap = firestore.collection(USER_NOTIFICATION_READS_COLLECTION).document(k)
                            .get().get(2, TimeUnit.SECONDS);
                    if (snap != null && snap.exists() && snap.get("readIds") instanceof List<?> list) {
                        for (Object o : list) {
                            if (o != null && !String.valueOf(o).isBlank()) seed.add(String.valueOf(o).trim());
                        }
                    }
                } catch (Exception e) {
                    logger.debug("Firestore hydrate for readIds {} skipped: {}", k, e.getMessage());
                }
            }
            return seed;
        });

        boolean changed = false;
        if (notificationIds != null) {
            for (String rawId : notificationIds) {
                if (rawId != null && !rawId.isBlank() && existing.add(rawId.trim())) {
                    changed = true;
                }
            }
        }

        List<String> trimmed = new ArrayList<>(existing);
        if (trimmed.size() > MAX_STORED_READ_IDS) {
            trimmed = trimmed.subList(trimmed.size() - MAX_STORED_READ_IDS, trimmed.size());
            Set<String> capped = ConcurrentHashMap.newKeySet();
            capped.addAll(trimmed);
            userReadIds.put(key, capped);
        }

        if (changed && firestore != null) {
            try {
                Map<String, Object> doc = new LinkedHashMap<>();
                doc.put("userId", userId.trim());
                doc.put("readIds", trimmed);
                doc.put("updatedAt", Instant.now().toString());
                firestore.collection(USER_NOTIFICATION_READS_COLLECTION).document(key)
                        .set(doc).get(3, TimeUnit.SECONDS);
            } catch (Exception e) {
                logger.warn("Firestore persist for user_notification_reads {} failed: {}", key, e.getMessage());
            }
        }
        return Collections.unmodifiableSet(new HashSet<>(userReadIds.getOrDefault(key, Set.of())));
    }

    public List<UserNotificationItem> listNotificationsForUser(String userId, String username, int limit) {
        return listNotificationsForUser(userId, username, null, limit);
    }

    public List<UserNotificationItem> listNotificationsForUser(String userId, String username, String email, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 100));
        String normId = userId != null ? userId.trim().toLowerCase(Locale.ROOT) : "";
        String normName = username != null ? username.trim().toLowerCase(Locale.ROOT) : "";
        String normEmail = email != null ? email.trim().toLowerCase(Locale.ROOT) : "";
        Set<String> readSet = !normId.isEmpty() ? getReadNotificationIds(userId) : Set.of();

        return inAppNotifications.values().stream()
                .filter(item -> matchesUser(item, normId, normName, normEmail))
                .sorted(Comparator.comparing(
                        n -> n.getCreatedAt() != null ? n.getCreatedAt() : "",
                        Comparator.reverseOrder()
                ))
                .limit(safeLimit)
                .map(item -> item.copyWithRead(item.getId() != null && readSet.contains(item.getId())))
                .collect(Collectors.toList());
    }

    private boolean matchesUser(UserNotificationItem item, String normId, String normName, String normEmail) {
        if (item == null) return false;
        if ("ALL".equalsIgnoreCase(item.getAudienceType())) return true;
        List<String> targets = item.getRecipientUserIds();
        if (targets == null || targets.isEmpty()) return false;
        for (String target : targets) {
            if (target == null) continue;
            String normTarget = target.trim().toLowerCase(Locale.ROOT);
            if (!normId.isEmpty() && normTarget.equals(normId)) return true;
            if (!normName.isEmpty() && normTarget.equals(normName)) return true;
            if (!normEmail.isEmpty() && normTarget.equals(normEmail)) return true;
        }
        return false;
    }

    // --- CAMPAIGNS CRUD & DISPATCH ---
    public List<NotificationCampaign> listCampaigns() {
        return campaigns.values().stream()
                .sorted(Comparator.comparing(
                        c -> c.getCreatedAt() != null ? c.getCreatedAt() : "",
                        Comparator.reverseOrder()
                ))
                .collect(Collectors.toList());
    }

    public NotificationCampaign createAndDispatch(NotificationCampaign req, String actor) {
        validateRequest(req);

        String nowIso = Instant.now().toString();
        NotificationCampaign campaign = new NotificationCampaign();
        campaign.setId("notif_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 5));
        campaign.setTitle(req.getTitle().trim());
        campaign.setMessage(req.getMessage().trim());
        campaign.setUrl(req.getUrl() != null ? req.getUrl().trim() : "");
        campaign.setDeliveryType(normalizeDeliveryType(req.getDeliveryType()));
        campaign.setAudienceType(normalizeAudienceType(req.getAudienceType()));
        campaign.setRecipientUserIds(req.getRecipientUserIds() != null
                ? req.getRecipientUserIds().stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isEmpty()).distinct().collect(Collectors.toList())
                : new ArrayList<>());
        campaign.setRecipientLabels(req.getRecipientLabels() != null ? new ArrayList<>(req.getRecipientLabels()) : new ArrayList<>());
        campaign.setTimezone(req.getTimezone() != null && !req.getTimezone().isBlank() ? req.getTimezone().trim() : "Asia/Ho_Chi_Minh");
        campaign.setScheduledAt(req.getScheduledAt() != null ? req.getScheduledAt().trim() : null);
        campaign.setDailyTime(req.getDailyTime() != null ? req.getDailyTime().trim() : null);
        campaign.setActive(true);
        campaign.setCreatedBy(actor != null ? actor : "admin");
        campaign.setCreatedAt(nowIso);
        campaign.setUpdatedAt(nowIso);

        switch (campaign.getDeliveryType()) {
            case "IMMEDIATE" -> {
                DispatchResult res = sendViaFcm(campaign);
                publishInAppNotification(campaign);
                campaign.setStatus("SENT");
                campaign.setOneSignalNotificationId(res.messageId);
                campaign.setDeliveryNote(res.note);
                campaign.setSentCount(1);
                campaign.setLastSentAt(nowIso);
            }
            case "SCHEDULED" -> {
                campaign.setStatus("SCHEDULED");
                campaign.setDeliveryNote("Đã đặt lịch hẹn gửi tự động qua Firebase FCM & Chuông thông báo lúc " + campaign.getScheduledAt() + ".");
            }
            case "DAILY" -> {
                campaign.setStatus("ACTIVE_DAILY");
                campaign.setActive(true);
                campaign.setDeliveryNote("Đã kích hoạt lịch gửi hằng ngày lúc " + campaign.getDailyTime() + " (" + campaign.getTimezone() + ") qua Firebase FCM & Chuông thông báo.");
            }
            default -> throw new IllegalArgumentException("Loại gửi không hợp lệ: " + campaign.getDeliveryType());
        }

        campaigns.put(campaign.getId(), campaign);
        persistCampaign(campaign);
        return campaign;
    }

    public NotificationCampaign toggleDailyCampaign(String id, boolean active) {
        NotificationCampaign campaign = campaigns.get(id);
        if (campaign == null) {
            throw new IllegalArgumentException("Không tìm thấy chiến dịch thông báo: " + id);
        }
        campaign.setActive(active);
        if ("DAILY".equals(campaign.getDeliveryType())) {
            campaign.setStatus(active ? "ACTIVE_DAILY" : "PAUSED");
        }
        campaign.setUpdatedAt(Instant.now().toString());
        persistCampaign(campaign);
        return campaign;
    }

    public NotificationCampaign triggerNow(String id) {
        NotificationCampaign campaign = campaigns.get(id);
        if (campaign == null) {
            throw new IllegalArgumentException("Không tìm thấy chiến dịch thông báo: " + id);
        }
        DispatchResult res = sendViaFcm(campaign);
        publishInAppNotification(campaign);
        campaign.setSentCount(campaign.getSentCount() + 1);
        campaign.setLastSentAt(Instant.now().toString());
        if (res.messageId != null) {
            campaign.setOneSignalNotificationId(res.messageId);
        }
        if (!"DAILY".equals(campaign.getDeliveryType())) {
            campaign.setStatus("SENT");
        }
        campaign.setDeliveryNote(res.note);
        campaign.setUpdatedAt(Instant.now().toString());
        persistCampaign(campaign);
        return campaign;
    }

    public boolean deleteCampaign(String id) {
        NotificationCampaign removed = campaigns.remove(id);
        if (removed == null) return false;
        deleteCampaignFromFirestore(id);
        return true;
    }

    /**
     * Checks active DAILY and due SCHEDULED campaigns every 15 seconds.
     */
    @Scheduled(fixedDelay = 15_000L)
    public void processDailyCampaigns() {
        Instant nowInstant = Instant.now();
        for (NotificationCampaign campaign : campaigns.values()) {
            if (!campaign.isActive()) continue;

            if ("SCHEDULED".equals(campaign.getDeliveryType()) && campaign.getSentCount() == 0
                    && campaign.getScheduledAt() != null && !campaign.getScheduledAt().isBlank()) {
                try {
                    Instant targetInstant = Instant.parse(campaign.getScheduledAt());
                    if (!nowInstant.isBefore(targetInstant)) {
                        DispatchResult res = sendViaFcm(campaign);
                        publishInAppNotification(campaign);
                        campaign.setSentCount(1);
                        campaign.setLastSentAt(nowInstant.toString());
                        campaign.setStatus("SENT");
                        campaign.setOneSignalNotificationId(res.messageId);
                        campaign.setDeliveryNote(res.note);
                        campaign.setUpdatedAt(nowInstant.toString());
                        persistCampaign(campaign);
                    }
                } catch (Exception e) {
                    logger.debug("Scheduled notification parse/dispatch skipped for {}: {}", campaign.getId(), e.getMessage());
                }
                continue;
            }

            if (!"DAILY".equals(campaign.getDeliveryType())) continue;
            if (campaign.getDailyTime() == null || !campaign.getDailyTime().matches("^\\d{2}:\\d{2}$")) continue;

            try {
                ZoneId zone = ZoneId.of(campaign.getTimezone() != null ? campaign.getTimezone() : "Asia/Ho_Chi_Minh");
                ZonedDateTime now = ZonedDateTime.now(zone);
                String today = now.toLocalDate().toString();
                if (today.equals(campaign.getLastTriggeredDate())) continue;

                LocalTime target = LocalTime.parse(campaign.getDailyTime(), HH_MM);
                LocalTime current = now.toLocalTime();
                if (!current.isBefore(target) && current.isBefore(target.plusMinutes(5))) {
                    DispatchResult res = sendViaFcm(campaign);
                    publishInAppNotification(campaign);
                    campaign.setLastTriggeredDate(today);
                    campaign.setLastSentAt(Instant.now().toString());
                    campaign.setSentCount(campaign.getSentCount() + 1);
                    if (res.messageId != null) {
                        campaign.setOneSignalNotificationId(res.messageId);
                    }
                    campaign.setDeliveryNote(res.note);
                    campaign.setUpdatedAt(Instant.now().toString());
                    persistCampaign(campaign);
                }
            } catch (Exception e) {
                logger.warn("Error evaluating daily notification {}: {}", campaign.getId(), e.getMessage());
            }
        }
    }

    private List<String> resolveTargetTokens(NotificationCampaign campaign) {
        if (fcmTokens.isEmpty()) return List.of();
        if ("ALL".equalsIgnoreCase(campaign.getAudienceType())) {
            return new ArrayList<>(fcmTokens.keySet());
        }
        Set<String> targets = campaign.getRecipientUserIds().stream()
                .filter(Objects::nonNull)
                .map(s -> s.trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
        if (targets.isEmpty()) return List.of();

        return fcmTokens.values().stream()
                .filter(rec -> {
                    String uid = rec.getUserId() != null ? rec.getUserId().trim().toLowerCase(Locale.ROOT) : "";
                    String uname = rec.getUsername() != null ? rec.getUsername().trim().toLowerCase(Locale.ROOT) : "";
                    return (!uid.isEmpty() && targets.contains(uid)) || (!uname.isEmpty() && targets.contains(uname));
                })
                .map(DeviceTokenRecord::getToken)
                .distinct()
                .collect(Collectors.toList());
    }

    private DispatchResult sendViaFcm(NotificationCampaign campaign) {
        List<String> tokens = resolveTargetTokens(campaign);
        String targetDesc = "ALL".equals(campaign.getAudienceType())
                ? "tất cả người dùng"
                : campaign.getRecipientUserIds().size() + " đối tượng đã chọn";

        if (!isFcmReady() || tokens.isEmpty()) {
            return new DispatchResult(
                    "inapp_" + UUID.randomUUID().toString().substring(0, 8),
                    "Đã gửi thông báo tới " + targetDesc + " qua Chuông thông báo & Pop-up trình duyệt."
            );
        }

        int totalSuccess = 0;
        int totalFailure = 0;
        List<String> staleTokens = new ArrayList<>();

        try {
            FirebaseMessaging messaging = FirebaseMessaging.getInstance();
            String path = campaign.getUrl() != null && !campaign.getUrl().isBlank() ? campaign.getUrl().trim() : "/roadmap";

            // FCM multicast allows up to 500 tokens per batch
            for (int i = 0; i < tokens.size(); i += 500) {
                List<String> batch = tokens.subList(i, Math.min(i + 500, tokens.size()));

                WebpushConfig.Builder webBuilder = WebpushConfig.builder()
                        .setNotification(WebpushNotification.builder()
                                .setTitle(campaign.getTitle())
                                .setBody(campaign.getMessage())
                                .setIcon("/icon-192.png")
                                .build());
                if (path.startsWith("http://") || path.startsWith("https://")) {
                    webBuilder.setFcmOptions(WebpushFcmOptions.withLink(path));
                }

                MulticastMessage message = MulticastMessage.builder()
                        .addAllTokens(batch)
                        .setNotification(Notification.builder()
                                .setTitle(campaign.getTitle())
                                .setBody(campaign.getMessage())
                                .build())
                        .setAndroidConfig(AndroidConfig.builder()
                                .setPriority(AndroidConfig.Priority.HIGH)
                                .setNotification(AndroidNotification.builder()
                                        .setTitle(campaign.getTitle())
                                        .setBody(campaign.getMessage())
                                        .setSound("default")
                                        .build())
                                .build())
                        .setWebpushConfig(webBuilder.build())
                        .putData("campaignId", campaign.getId() != null ? campaign.getId() : "")
                        .putData("title", campaign.getTitle())
                        .putData("message", campaign.getMessage())
                        .putData("path", path)
                        .build();

                BatchResponse response = messaging.sendEachForMulticast(message);
                totalSuccess += response.getSuccessCount();
                totalFailure += response.getFailureCount();

                List<SendResponse> responses = response.getResponses();
                for (int j = 0; j < responses.size(); j++) {
                    SendResponse sr = responses.get(j);
                    if (!sr.isSuccessful() && sr.getException() != null) {
                        MessagingErrorCode code = sr.getException().getMessagingErrorCode();
                        if (code == MessagingErrorCode.UNREGISTERED || code == MessagingErrorCode.INVALID_ARGUMENT) {
                            staleTokens.add(batch.get(j));
                        }
                    }
                }
            }

            staleTokens.forEach(this::unregisterFcmToken);

            String note = totalSuccess > 0
                    ? "Đã gửi Push FCM thành công tới " + totalSuccess + "/" + tokens.size() + " thiết bị & hiển thị trong chuông thông báo."
                    : "Đã lưu vào chuông thông báo trong ứng dụng (FCM gửi không thành công tới " + totalFailure + " thiết bị cũ).";
            return new DispatchResult("fcm_" + UUID.randomUUID().toString().substring(0, 8), note);
        } catch (Exception e) {
            logger.warn("Firebase FCM multicast dispatch failed: {}", e.getMessage());
            return new DispatchResult(
                    "inapp_" + UUID.randomUUID().toString().substring(0, 8),
                    "Đã gửi qua chuông thông báo trong ứng dụng (lỗi FCM: " + e.getMessage() + ")."
            );
        }
    }

    private void validateRequest(NotificationCampaign req) {
        if (req == null) throw new IllegalArgumentException("Dữ liệu thông báo không hợp lệ.");
        if (req.getTitle() == null || req.getTitle().trim().isEmpty()) {
            throw new IllegalArgumentException("Vui lòng nhập tiêu đề thông báo.");
        }
        if (req.getMessage() == null || req.getMessage().trim().isEmpty()) {
            throw new IllegalArgumentException("Vui lòng nhập nội dung thông báo.");
        }
        String delivery = normalizeDeliveryType(req.getDeliveryType());
        if ("SCHEDULED".equals(delivery)) {
            if (req.getScheduledAt() == null || req.getScheduledAt().trim().isEmpty()) {
                throw new IllegalArgumentException("Vui lòng chọn ngày và giờ hẹn gửi.");
            }
        } else if ("DAILY".equals(delivery)) {
            if (req.getDailyTime() == null || !req.getDailyTime().trim().matches("^([01]\\d|2[0-3]):[0-5]\\d$")) {
                throw new IllegalArgumentException("Vui lòng chọn giờ gửi hằng ngày đúng định dạng HH:mm (VD: 20:00).");
            }
        }

        String audience = normalizeAudienceType(req.getAudienceType());
        if ("SELECTED_USERS".equals(audience)) {
            if (req.getRecipientUserIds() == null || req.getRecipientUserIds().isEmpty()) {
                throw new IllegalArgumentException("Vui lòng thêm ít nhất 1 đối tượng nhận thông báo.");
            }
        }
    }

    private String normalizeDeliveryType(String raw) {
        if (raw == null || raw.isBlank()) return "IMMEDIATE";
        String up = raw.trim().toUpperCase(Locale.ROOT);
        return switch (up) {
            case "IMMEDIATE", "SCHEDULED", "DAILY" -> up;
            default -> throw new IllegalArgumentException("Kiểu gửi phải là IMMEDIATE, SCHEDULED hoặc DAILY.");
        };
    }

    private String normalizeAudienceType(String raw) {
        if (raw == null || raw.isBlank()) return "ALL";
        String up = raw.trim().toUpperCase(Locale.ROOT);
        return switch (up) {
            case "ALL", "SELECTED_USERS" -> up;
            default -> throw new IllegalArgumentException("Đối tượng nhận phải là ALL hoặc SELECTED_USERS.");
        };
    }

    private record DispatchResult(String messageId, String note) {}
}
