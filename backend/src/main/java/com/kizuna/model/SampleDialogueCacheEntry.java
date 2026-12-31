package com.kizuna.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Persistent Firestore cache entry for Quest 4 2-speaker sample dialogues (`sample_dialogue_cache`).
 * Isolated from master `milestone_quests` so Admin edits and cached AI dialogues never mutate curriculum seed data.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public class SampleDialogueCacheEntry {
    private String id;
    private String milestoneId;
    private String scenarioTitle;
    private String scenarioSummaryVi;
    private List<Map<String, Object>> lines = new ArrayList<>();
    private String coachMode = "AI_LIVE"; // AI_LIVE | LOCAL_LLM | ADMIN_CURATED
    private boolean lockedByAdmin = false;
    private String updatedBy = "system";
    private String updatedAt;
    private long updatedAtMs;

    public SampleDialogueCacheEntry() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getMilestoneId() { return milestoneId; }
    public void setMilestoneId(String milestoneId) { this.milestoneId = milestoneId; }

    public String getScenarioTitle() { return scenarioTitle; }
    public void setScenarioTitle(String scenarioTitle) { this.scenarioTitle = scenarioTitle; }

    public String getScenarioSummaryVi() { return scenarioSummaryVi; }
    public void setScenarioSummaryVi(String scenarioSummaryVi) { this.scenarioSummaryVi = scenarioSummaryVi; }

    public List<Map<String, Object>> getLines() { return lines; }
    public void setLines(List<Map<String, Object>> lines) { this.lines = lines == null ? new ArrayList<>() : lines; }

    public String getCoachMode() { return coachMode; }
    public void setCoachMode(String coachMode) { this.coachMode = coachMode; }

    public boolean isLockedByAdmin() { return lockedByAdmin; }
    public void setLockedByAdmin(boolean lockedByAdmin) { this.lockedByAdmin = lockedByAdmin; }

    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }

    public long getUpdatedAtMs() { return updatedAtMs; }
    public void setUpdatedAtMs(long updatedAtMs) { this.updatedAtMs = updatedAtMs; }
}
