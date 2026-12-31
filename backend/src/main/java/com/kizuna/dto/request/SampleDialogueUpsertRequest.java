package com.kizuna.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class SampleDialogueUpsertRequest {

    @NotBlank(message = "milestoneId không được để trống")
    @Size(max = 120)
    private String milestoneId;

    @NotBlank(message = "scenarioTitle không được để trống")
    @Size(max = 200)
    private String scenarioTitle;

    @NotBlank(message = "scenarioSummaryVi không được để trống")
    @Size(max = 500)
    private String scenarioSummaryVi;

    @NotEmpty(message = "lines phải có ít nhất 2 câu hội thoại")
    @Size(min = 2, max = 10, message = "lines gồm từ 2 đến 10 câu hội thoại")
    private List<Map<String, Object>> lines = new ArrayList<>();

    private Boolean lockedByAdmin = Boolean.TRUE;

    public SampleDialogueUpsertRequest() {}

    public String getMilestoneId() { return milestoneId; }
    public void setMilestoneId(String milestoneId) { this.milestoneId = milestoneId; }

    public String getScenarioTitle() { return scenarioTitle; }
    public void setScenarioTitle(String scenarioTitle) { this.scenarioTitle = scenarioTitle; }

    public String getScenarioSummaryVi() { return scenarioSummaryVi; }
    public void setScenarioSummaryVi(String scenarioSummaryVi) { this.scenarioSummaryVi = scenarioSummaryVi; }

    public List<Map<String, Object>> getLines() { return lines; }
    public void setLines(List<Map<String, Object>> lines) { this.lines = lines; }

    public Boolean getLockedByAdmin() { return lockedByAdmin; }
    public void setLockedByAdmin(Boolean lockedByAdmin) { this.lockedByAdmin = lockedByAdmin; }
}
