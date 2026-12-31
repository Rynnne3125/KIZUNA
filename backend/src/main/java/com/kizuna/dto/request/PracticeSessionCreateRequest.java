package com.kizuna.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class PracticeSessionCreateRequest {

    @NotBlank(message = "skill không được để trống")
    @Pattern(
            regexp = "LISTENING|SPEAKING|VOCAB_WRITING|KANJI_WRITING|ROLEPLAY",
            message = "skill không hợp lệ"
    )
    private String skill;

    @Size(max = 16)
    private String level;

    @Size(max = 160)
    private String refId;

    @NotBlank(message = "title không được để trống")
    @Size(max = 220)
    private String title;

    @Min(0)
    @Max(100)
    private int scorePercent;

    @Min(0)
    @Max(500)
    private int totalItems;

    @Min(0)
    @Max(500)
    private int correctItems;

    @Size(max = 20)
    private List<String> weakItems = new ArrayList<>();

    @Size(max = 600)
    private String notes;

    @Size(max = 12)
    private List<Map<String, String>> turns = new ArrayList<>();

    @Size(max = 40)
    private String coachMode;

    @Min(0)
    @Max(7200)
    private int durationSeconds;

    public PracticeSessionCreateRequest() {}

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
    public void setWeakItems(List<String> weakItems) { this.weakItems = weakItems; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public List<Map<String, String>> getTurns() { return turns; }
    public void setTurns(List<Map<String, String>> turns) { this.turns = turns; }

    public String getCoachMode() { return coachMode; }
    public void setCoachMode(String coachMode) { this.coachMode = coachMode; }

    public int getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(int durationSeconds) { this.durationSeconds = durationSeconds; }
}
