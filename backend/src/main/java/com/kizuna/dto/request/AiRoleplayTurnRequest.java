package com.kizuna.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;

/**
 * Request payload for one conversational turn in Quest 4 multi-turn stateful roleplay.
 */
public class AiRoleplayTurnRequest {

    public static class TurnMessage {
        private String role; // "SENSEI" | "USER"
        private String text;

        public TurnMessage() {}

        public TurnMessage(String role, String text) {
            this.role = role;
            this.text = text;
        }

        public String getRole() { return role; }
        public void setRole(String role) { this.role = role; }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }
    }

    private String milestoneId;
    private String milestoneTitle;
    private String scenarioTitle;
    private String partnerName;
    private String partnerRole;
    private String partnerOpeningJp;
    private String partnerOpeningVi;
    private String learnerPrompt;
    private String sampleAnswer;
    private String learnerRole;   // "female" | "male"
    private String partnerGender; // "female" | "male"
    private String jlptLevel;

    @NotBlank(message = "studentInput không được để trống")
    @Size(max = 500, message = "studentInput tối đa 500 ký tự")
    private String studentInput;

    @Min(1)
    @Max(6)
    private int turnNumber = 1;

    @Min(2)
    @Max(6)
    private int maxTurns = 5;

    private List<String> goals = new ArrayList<>();
    private List<String> completedGoals = new ArrayList<>();
    private List<String> requiredKeywords = new ArrayList<>();
    private List<String> whitelistVocabulary = new ArrayList<>();
    private List<String> whitelistGrammar = new ArrayList<>();
    private List<TurnMessage> history = new ArrayList<>();
    private List<Integer> priorScores = new ArrayList<>();
    private List<String> priorErrors = new ArrayList<>();
    private List<TurnMessage> sampleDialogue = new ArrayList<>();

    public AiRoleplayTurnRequest() {}

    public String getMilestoneId() { return milestoneId; }
    public void setMilestoneId(String milestoneId) { this.milestoneId = milestoneId; }

    public String getMilestoneTitle() { return milestoneTitle; }
    public void setMilestoneTitle(String milestoneTitle) { this.milestoneTitle = milestoneTitle; }

    public String getScenarioTitle() { return scenarioTitle; }
    public void setScenarioTitle(String scenarioTitle) { this.scenarioTitle = scenarioTitle; }

    public String getPartnerName() { return partnerName; }
    public void setPartnerName(String partnerName) { this.partnerName = partnerName; }

    public String getPartnerRole() { return partnerRole; }
    public void setPartnerRole(String partnerRole) { this.partnerRole = partnerRole; }

    public String getPartnerOpeningJp() { return partnerOpeningJp; }
    public void setPartnerOpeningJp(String partnerOpeningJp) { this.partnerOpeningJp = partnerOpeningJp; }

    public String getPartnerOpeningVi() { return partnerOpeningVi; }
    public void setPartnerOpeningVi(String partnerOpeningVi) { this.partnerOpeningVi = partnerOpeningVi; }

    public String getLearnerPrompt() { return learnerPrompt; }
    public void setLearnerPrompt(String learnerPrompt) { this.learnerPrompt = learnerPrompt; }

    public String getSampleAnswer() { return sampleAnswer; }
    public void setSampleAnswer(String sampleAnswer) { this.sampleAnswer = sampleAnswer; }

    public String getLearnerRole() { return learnerRole; }
    public void setLearnerRole(String learnerRole) { this.learnerRole = learnerRole; }

    public String getPartnerGender() { return partnerGender; }
    public void setPartnerGender(String partnerGender) { this.partnerGender = partnerGender; }

    public String getJlptLevel() { return jlptLevel; }
    public void setJlptLevel(String jlptLevel) { this.jlptLevel = jlptLevel; }

    public String getStudentInput() { return studentInput; }
    public void setStudentInput(String studentInput) { this.studentInput = studentInput; }

    public int getTurnNumber() { return turnNumber; }
    public void setTurnNumber(int turnNumber) { this.turnNumber = turnNumber; }

    public int getMaxTurns() { return maxTurns; }
    public void setMaxTurns(int maxTurns) { this.maxTurns = maxTurns; }

    public List<String> getGoals() { return goals; }
    public void setGoals(List<String> goals) { this.goals = goals; }

    public List<String> getCompletedGoals() { return completedGoals; }
    public void setCompletedGoals(List<String> completedGoals) { this.completedGoals = completedGoals; }

    public List<String> getRequiredKeywords() { return requiredKeywords; }
    public void setRequiredKeywords(List<String> requiredKeywords) { this.requiredKeywords = requiredKeywords; }

    public List<String> getWhitelistVocabulary() { return whitelistVocabulary; }
    public void setWhitelistVocabulary(List<String> whitelistVocabulary) { this.whitelistVocabulary = whitelistVocabulary; }

    public List<String> getWhitelistGrammar() { return whitelistGrammar; }
    public void setWhitelistGrammar(List<String> whitelistGrammar) { this.whitelistGrammar = whitelistGrammar; }

    public List<TurnMessage> getHistory() { return history; }
    public void setHistory(List<TurnMessage> history) { this.history = history; }

    public List<Integer> getPriorScores() { return priorScores; }
    public void setPriorScores(List<Integer> priorScores) { this.priorScores = priorScores; }

    public List<String> getPriorErrors() { return priorErrors; }
    public void setPriorErrors(List<String> priorErrors) { this.priorErrors = priorErrors; }

    public List<TurnMessage> getSampleDialogue() { return sampleDialogue; }
    public void setSampleDialogue(List<TurnMessage> sampleDialogue) { this.sampleDialogue = sampleDialogue; }
}
