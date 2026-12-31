package com.kizuna.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.util.List;

public class PracticeSessionUpdateRequest {

    @Size(max = 220)
    private String title;

    @Min(0)
    @Max(100)
    private Integer scorePercent;

    @Size(max = 600)
    private String notes;

    @Size(max = 20)
    private List<String> weakItems;

    public PracticeSessionUpdateRequest() {}

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public Integer getScorePercent() { return scorePercent; }
    public void setScorePercent(Integer scorePercent) { this.scorePercent = scorePercent; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public List<String> getWeakItems() { return weakItems; }
    public void setWeakItems(List<String> weakItems) { this.weakItems = weakItems; }
}
