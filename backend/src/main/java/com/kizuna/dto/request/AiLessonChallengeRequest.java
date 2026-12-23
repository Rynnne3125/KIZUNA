package com.kizuna.dto.request;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import java.util.ArrayList;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public class AiLessonChallengeRequest {

    @NotBlank(message = "kind là bắt buộc (VOCAB hoặc GRAMMAR)")
    private String kind = "VOCAB";

    private String level = "N5";
    private String bookName = "";

    @NotBlank(message = "unitTitle là bắt buộc")
    private String unitTitle = "";

    /** EASY | MEDIUM | HARD */
    private String difficulty = "MEDIUM";

    @Min(value = 8, message = "Số lượng câu tối thiểu là 8")
    @Max(value = 20, message = "Số lượng câu tối đa là 20")
    private int questionCount = 10;

    private boolean allowOutOfLevelVocab = false;

    private List<LessonItemPayload> items = new ArrayList<>();

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class LessonItemPayload {
        private String term;
        private String reading;
        private String meaning;
        private String exampleJp;
        private String exampleVi;
        private String explanation;

        public LessonItemPayload() {}

        public String getTerm() { return term; }
        public void setTerm(String term) { this.term = term; }

        public String getReading() { return reading; }
        public void setReading(String reading) { this.reading = reading; }

        public String getMeaning() { return meaning; }
        public void setMeaning(String meaning) { this.meaning = meaning; }

        public String getExampleJp() { return exampleJp; }
        public void setExampleJp(String exampleJp) { this.exampleJp = exampleJp; }

        public String getExampleVi() { return exampleVi; }
        public void setExampleVi(String exampleVi) { this.exampleVi = exampleVi; }

        public String getExplanation() { return explanation; }
        public void setExplanation(String explanation) { this.explanation = explanation; }
    }

    public AiLessonChallengeRequest() {}

    public String getKind() { return kind; }
    public void setKind(String kind) { this.kind = kind; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public String getBookName() { return bookName; }
    public void setBookName(String bookName) { this.bookName = bookName; }

    public String getUnitTitle() { return unitTitle; }
    public void setUnitTitle(String unitTitle) { this.unitTitle = unitTitle; }

    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }

    public int getQuestionCount() { return questionCount; }
    public void setQuestionCount(int questionCount) { this.questionCount = questionCount; }

    public boolean isAllowOutOfLevelVocab() { return allowOutOfLevelVocab; }
    public void setAllowOutOfLevelVocab(boolean allowOutOfLevelVocab) { this.allowOutOfLevelVocab = allowOutOfLevelVocab; }

    public List<LessonItemPayload> getItems() { return items; }
    public void setItems(List<LessonItemPayload> items) {
        this.items = items != null ? items : new ArrayList<>();
    }
}
