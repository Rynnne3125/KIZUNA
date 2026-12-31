package com.kizuna.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;

/**
 * Request payload to generate or retrieve a natural 2-speaker sample dialogue
 * grounded in a roadmap milestone's vocabulary and grammar.
 */
public class AiSampleDialogueRequest {

    @NotBlank(message = "milestoneId không được để trống")
    @Size(max = 120, message = "milestoneId tối đa 120 ký tự")
    private String milestoneId;

    @Size(max = 200)
    private String milestoneTitle;

    @Size(max = 200)
    private String scenarioTitle;

    @Size(max = 500)
    private String scenarioContext;

    @Size(max = 300)
    private String partnerOpeningJp;

    @Size(max = 300)
    private String partnerOpeningVi;

    @Size(max = 300)
    private String sampleAnswer;

    @Size(max = 16)
    private String jlptLevel;

    @Size(max = 60)
    private String femaleName = "Aoi (葵)";

    @Size(max = 60)
    private String maleName = "Haruto (陽翔)";

    private List<String> vocabulary = new ArrayList<>();
    private List<String> grammar = new ArrayList<>();
    private List<String> requiredKeywords = new ArrayList<>();

    public AiSampleDialogueRequest() {}

    public String getMilestoneId() { return milestoneId; }
    public void setMilestoneId(String milestoneId) { this.milestoneId = milestoneId; }

    public String getMilestoneTitle() { return milestoneTitle; }
    public void setMilestoneTitle(String milestoneTitle) { this.milestoneTitle = milestoneTitle; }

    public String getScenarioTitle() { return scenarioTitle; }
    public void setScenarioTitle(String scenarioTitle) { this.scenarioTitle = scenarioTitle; }

    public String getScenarioContext() { return scenarioContext; }
    public void setScenarioContext(String scenarioContext) { this.scenarioContext = scenarioContext; }

    public String getPartnerOpeningJp() { return partnerOpeningJp; }
    public void setPartnerOpeningJp(String partnerOpeningJp) { this.partnerOpeningJp = partnerOpeningJp; }

    public String getPartnerOpeningVi() { return partnerOpeningVi; }
    public void setPartnerOpeningVi(String partnerOpeningVi) { this.partnerOpeningVi = partnerOpeningVi; }

    public String getSampleAnswer() { return sampleAnswer; }
    public void setSampleAnswer(String sampleAnswer) { this.sampleAnswer = sampleAnswer; }

    public String getJlptLevel() { return jlptLevel; }
    public void setJlptLevel(String jlptLevel) { this.jlptLevel = jlptLevel; }

    public String getFemaleName() { return femaleName; }
    public void setFemaleName(String femaleName) { this.femaleName = femaleName; }

    public String getMaleName() { return maleName; }
    public void setMaleName(String maleName) { this.maleName = maleName; }

    public List<String> getVocabulary() { return vocabulary; }
    public void setVocabulary(List<String> vocabulary) { this.vocabulary = vocabulary; }

    public List<String> getGrammar() { return grammar; }
    public void setGrammar(List<String> grammar) { this.grammar = grammar; }

    public List<String> getRequiredKeywords() { return requiredKeywords; }
    public void setRequiredKeywords(List<String> requiredKeywords) { this.requiredKeywords = requiredKeywords; }
}
