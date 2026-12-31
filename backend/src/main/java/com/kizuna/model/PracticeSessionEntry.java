package com.kizuna.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Lightweight persisted learner practice session summary (`user_practice_sessions`).
 * Stores skill metrics, weak items, and compact roleplay turn previews without storing heavy audio blobs.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public class PracticeSessionEntry {
    private String id;
    private String userId;
    private String username;
    private String skill; // LISTENING | SPEAKING | VOCAB_WRITING | KANJI_WRITING | ROLEPLAY
    private String level;
    private String refId;
    private String title;
    private int scorePercent;
    private int totalItems;
    private int correctItems;
    private List<String> weakItems = new ArrayList<>();
    private String notes;
    private List<Map<String, String>> turns = new ArrayList<>();
    private String coachMode;
    private int durationSeconds;
    private String createdAt;
    private long createdAtMs;

    public PracticeSessionEntry() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getSkill() { return skill; }
    public void setSkill(String skill) { this.skill = skill; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public String getRefId() { return refId; }
    public void setRefId(String refId) { this.refId = refId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public int getScorePercent() { return scorePercent; }
    public void setScorePercent(int scorePercent) { this.scorePercent = scorePercent; }

    public int getTotalItems() { return totalItems; }
    public void setTotalItems(int totalItems) { this.totalItems = totalItems; }

    public int getCorrectItems() { return correctItems; }
    public void setCorrectItems(int correctItems) { this.correctItems = correctItems; }

    public List<String> getWeakItems() { return weakItems; }
    public void setWeakItems(List<String> weakItems) { this.weakItems = weakItems == null ? new ArrayList<>() : weakItems; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public List<Map<String, String>> getTurns() { return turns; }
    public void setTurns(List<Map<String, String>> turns) { this.turns = turns == null ? new ArrayList<>() : turns; }

    public String getCoachMode() { return coachMode; }
    public void setCoachMode(String coachMode) { this.coachMode = coachMode; }

    public int getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(int durationSeconds) { this.durationSeconds = durationSeconds; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public long getCreatedAtMs() { return createdAtMs; }
    public void setCreatedAtMs(long createdAtMs) { this.createdAtMs = createdAtMs; }
}
