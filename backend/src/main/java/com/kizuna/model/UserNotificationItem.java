package com.kizuna.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.ArrayList;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public class UserNotificationItem {
    private String id;
    private String campaignId;
    private String title;
    private String message;
    private String url;
    private String deliveryType = "IMMEDIATE";
    private String audienceType = "ALL";
    private List<String> recipientUserIds = new ArrayList<>();
    private String createdBy;
    private String createdAt;
    private boolean read;

    public UserNotificationItem() {}

    public UserNotificationItem copyWithRead(boolean isRead) {
        UserNotificationItem copy = new UserNotificationItem();
        copy.setId(this.id);
        copy.setCampaignId(this.campaignId);
        copy.setTitle(this.title);
        copy.setMessage(this.message);
        copy.setUrl(this.url);
        copy.setDeliveryType(this.deliveryType);
        copy.setAudienceType(this.audienceType);
        copy.setRecipientUserIds(new ArrayList<>(this.recipientUserIds));
        copy.setCreatedBy(this.createdBy);
        copy.setCreatedAt(this.createdAt);
        copy.setRead(isRead);
        return copy;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCampaignId() { return campaignId; }
    public void setCampaignId(String campaignId) { this.campaignId = campaignId; }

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

    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public boolean isRead() { return read; }
    public void setRead(boolean read) { this.read = read; }
}
