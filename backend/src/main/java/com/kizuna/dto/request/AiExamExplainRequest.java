package com.kizuna.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;

public class AiExamExplainRequest {

    @NotBlank(message = "questionId không được để trống")
    @Size(max = 120)
    private String questionId;

    private String examId;
    private String level;
    private String sectionTitle;

    @NotBlank(message = "questionText không được để trống")
    @Size(max = 4000)
    private String questionText;

    @Size(max = 4000)
    private String passageContext;

    private List<String> options = new ArrayList<>();
    private String correctAnswer;

    public AiExamExplainRequest() {}

    public String getQuestionId() { return questionId; }
    public void setQuestionId(String questionId) { this.questionId = questionId; }

    public String getExamId() { return examId; }
    public void setExamId(String examId) { this.examId = examId; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public String getSectionTitle() { return sectionTitle; }
    public void setSectionTitle(String sectionTitle) { this.sectionTitle = sectionTitle; }

    public String getQuestionText() { return questionText; }
    public void setQuestionText(String questionText) { this.questionText = questionText; }

    public String getPassageContext() { return passageContext; }
    public void setPassageContext(String passageContext) { this.passageContext = passageContext; }

    public List<String> getOptions() { return options; }
    public void setOptions(List<String> options) { this.options = options; }

    public String getCorrectAnswer() { return correctAnswer; }
    public void setCorrectAnswer(String correctAnswer) { this.correctAnswer = correctAnswer; }
}
