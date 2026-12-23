package com.kizuna.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.ArrayList;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public class NotificationCampaign {
    private String id;
    private String title;
    private String message;
    private String url;

    /** IMMEDIATE | SCHEDULED | DAILY */
    private String deliveryType = "IMMEDIATE";

    /** ALL | SELECTED_USERS */
    private String audienceType = "ALL";

    private List<String> recipientUserIds = new ArrayList<>();
    private List<String> recipientLabels = new ArrayList<>();

    /** ISO-8601 timestamp for SCHEDULED mode */
    private String scheduledAt;

    /** HH:mm (24h) for DAILY mode */
    private String dailyTime;

    private String timezone = "Asia/Ho_Chi_Minh";
    private boolean active = true;

    /** SENT | SCHEDULED | ACTIVE_DAILY | PAUSED | CANCELLED | SIMULATED | FAILED */
    private String status = "SENT";

    private String oneSignalNotificationId;
    private String deliveryNote;
    private String lastSentAt;
    private String lastTriggeredDate;
    private int sentCount = 0;

    private String createdBy;
    private String createdAt;
    private String updatedAt;

    public NotificationCampaign() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public String getDeliveryType() { return deliveryType; }
    public void setDeliveryType(String deliveryType) { this.deliveryType = deliveryType; }

    public String getAudienceType() { return audienceType; }
    public void setAudienceType(String audienceType) { this.audienceType = audienceType; }

    public List<String> getRecipientUserIds() { return recipientUserIds; }
    public void setRecipientUserIds(List<String> recipientUserIds) {
        this.recipientUserIds = recipientUserIds != null ? recipientUserIds : new ArrayList<>();
    }

    public List<String> getRecipientLabels() { return recipientLabels; }
    public void setRecipientLabels(List<String> recipientLabels) {
        this.recipientLabels = recipientLabels != null ? recipientLabels : new ArrayList<>();
    }

    public String getScheduledAt() { return scheduledAt; }
    public void setScheduledAt(String scheduledAt) { this.scheduledAt = scheduledAt; }

    public String getDailyTime() { return dailyTime; }
    public void setDailyTime(String dailyTime) { this.dailyTime = dailyTime; }

    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getOneSignalNotificationId() { return oneSignalNotificationId; }
    public void setOneSignalNotificationId(String oneSignalNotificationId) { this.oneSignalNotificationId = oneSignalNotificationId; }

    public String getDeliveryNote() { return deliveryNote; }
    public void setDeliveryNote(String deliveryNote) { this.deliveryNote = deliveryNote; }

    public String getLastSentAt() { return lastSentAt; }
    public void setLastSentAt(String lastSentAt) { this.lastSentAt = lastSentAt; }

    public String getLastTriggeredDate() { return lastTriggeredDate; }
    public void setLastTriggeredDate(String lastTriggeredDate) { this.lastTriggeredDate = lastTriggeredDate; }

    public int getSentCount() { return sentCount; }
    public void setSentCount(int sentCount) { this.sentCount = sentCount; }

    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
}
