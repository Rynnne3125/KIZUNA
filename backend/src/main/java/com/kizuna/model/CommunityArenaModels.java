package com.kizuna.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Data models for KIZUNA Community Review Arena ("Phòng Ôn Tập Cộng Đồng").
 * Admin authors whitelist-scoped review sets; learners join shared rooms, ready up,
 * compete with speed/streak scoring, and review rankings and error analyses.
 */
public final class CommunityArenaModels {

    private CommunityArenaModels() {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class CommunityQuizSet {
        private String id;
        private String title;
        private String description = "";
        private String level = "MIXED"; // N5, N4, N3, N2, N1, MIXED
        private List<String> milestoneIds = new ArrayList<>();
        private List<String> vocabWhitelistIds = new ArrayList<>();
        private List<String> kanjiWhitelistIds = new ArrayList<>();
        private List<String> grammarWhitelistIds = new ArrayList<>();
        private int questionCount = 10;
        private int secondsPerQuestion = 20;
        private boolean published = true;
        private int vocabCount;
        private int kanjiCount;
        private int grammarCount;
        private String createdBy;
        private Long createdAt;
        private Long updatedAt;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }

        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }

        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }

        public String getLevel() { return level; }
        public void setLevel(String level) { this.level = level; }

        public List<String> getMilestoneIds() { return milestoneIds; }
        public void setMilestoneIds(List<String> milestoneIds) { this.milestoneIds = milestoneIds; }

        public List<String> getVocabWhitelistIds() { return vocabWhitelistIds; }
        public void setVocabWhitelistIds(List<String> vocabWhitelistIds) { this.vocabWhitelistIds = vocabWhitelistIds; }

        public List<String> getKanjiWhitelistIds() { return kanjiWhitelistIds; }
        public void setKanjiWhitelistIds(List<String> kanjiWhitelistIds) { this.kanjiWhitelistIds = kanjiWhitelistIds; }

        public List<String> getGrammarWhitelistIds() { return grammarWhitelistIds; }
        public void setGrammarWhitelistIds(List<String> grammarWhitelistIds) { this.grammarWhitelistIds = grammarWhitelistIds; }

        public int getQuestionCount() { return questionCount; }
        public void setQuestionCount(int questionCount) { this.questionCount = questionCount; }

        public int getSecondsPerQuestion() { return secondsPerQuestion; }
        public void setSecondsPerQuestion(int secondsPerQuestion) { this.secondsPerQuestion = secondsPerQuestion; }

        public boolean isPublished() { return published; }
        public void setPublished(boolean published) { this.published = published; }

        public int getVocabCount() { return vocabCount; }
        public void setVocabCount(int vocabCount) { this.vocabCount = vocabCount; }

        public int getKanjiCount() { return kanjiCount; }
        public void setKanjiCount(int kanjiCount) { this.kanjiCount = kanjiCount; }

        public int getGrammarCount() { return grammarCount; }
        public void setGrammarCount(int grammarCount) { this.grammarCount = grammarCount; }

        public String getCreatedBy() { return createdBy; }
        public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }

        public Long getCreatedAt() { return createdAt; }
        public void setCreatedAt(Long createdAt) { this.createdAt = createdAt; }

        public Long getUpdatedAt() { return updatedAt; }
        public void setUpdatedAt(Long updatedAt) { this.updatedAt = updatedAt; }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ArenaOption {
        private String id;
        private String label;

        public ArenaOption() {}

        public ArenaOption(String id, String label) {
            this.id = id;
            this.label = label;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }

        public String getLabel() { return label; }
        public void setLabel(String label) { this.label = label; }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ArenaQuestion {
        private String id;
        private int index;
        private String itemId;
        private String itemType; // VOCABULARY, KANJI, GRAMMAR
        private String prompt;
        private String subPrompt;
        private List<ArenaOption> options = new ArrayList<>();
        private String correctOptionId;
        private String explanation;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }

        public int getIndex() { return index; }
        public void setIndex(int index) { this.index = index; }

        public String getItemId() { return itemId; }
        public void setItemId(String itemId) { this.itemId = itemId; }

        public String getItemType() { return itemType; }
        public void setItemType(String itemType) { this.itemType = itemType; }

        public String getPrompt() { return prompt; }
        public void setPrompt(String prompt) { this.prompt = prompt; }

        public String getSubPrompt() { return subPrompt; }
        public void setSubPrompt(String subPrompt) { this.subPrompt = subPrompt; }

        public List<ArenaOption> getOptions() { return options; }
        public void setOptions(List<ArenaOption> options) { this.options = options; }

        public String getCorrectOptionId() { return correctOptionId; }
        public void setCorrectOptionId(String correctOptionId) { this.correctOptionId = correctOptionId; }

        public String getExplanation() { return explanation; }
        public void setExplanation(String explanation) { this.explanation = explanation; }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ArenaAnswerRecord {
        private String questionId;
        private String itemId;
        private String itemType;
        private String prompt;
        private String selectedOptionId;
        private String selectedLabel;
        private String correctOptionId;
        private String correctLabel;
        private boolean correct;
        private long responseTimeMs;
        private int pointsAwarded;
        private String explanation;

        public String getQuestionId() { return questionId; }
        public void setQuestionId(String questionId) { this.questionId = questionId; }

        public String getItemId() { return itemId; }
        public void setItemId(String itemId) { this.itemId = itemId; }

        public String getItemType() { return itemType; }
        public void setItemType(String itemType) { this.itemType = itemType; }

        public String getPrompt() { return prompt; }
        public void setPrompt(String prompt) { this.prompt = prompt; }

        public String getSelectedOptionId() { return selectedOptionId; }
        public void setSelectedOptionId(String selectedOptionId) { this.selectedOptionId = selectedOptionId; }

        public String getSelectedLabel() { return selectedLabel; }
        public void setSelectedLabel(String selectedLabel) { this.selectedLabel = selectedLabel; }

        public String getCorrectOptionId() { return correctOptionId; }
        public void setCorrectOptionId(String correctOptionId) { this.correctOptionId = correctOptionId; }

        public String getCorrectLabel() { return correctLabel; }
        public void setCorrectLabel(String correctLabel) { this.correctLabel = correctLabel; }

        public boolean isCorrect() { return correct; }
        public void setCorrect(boolean correct) { this.correct = correct; }

        public long getResponseTimeMs() { return responseTimeMs; }
        public void setResponseTimeMs(long responseTimeMs) { this.responseTimeMs = responseTimeMs; }

        public int getPointsAwarded() { return pointsAwarded; }
        public void setPointsAwarded(int pointsAwarded) { this.pointsAwarded = pointsAwarded; }

        public String getExplanation() { return explanation; }
        public void setExplanation(String explanation) { this.explanation = explanation; }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ArenaParticipant {
        private String userId;
        private String username;
        private String fullName;
        private boolean ready;
        private int score;
        private int correctCount;
        private int wrongCount;
        private int currentQuestionIndex;
        private int streak;
        private int bestStreak;
        private long totalResponseTimeMs;
        private boolean finished;
        private Long joinedAt;
        private List<ArenaAnswerRecord> answers = new ArrayList<>();

        public String getUserId() { return userId; }
        public void setUserId(String userId) { this.userId = userId; }

        public String getUsername() { return username; }
        public void setUsername(String username) { this.username = username; }

        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }

        public boolean isReady() { return ready; }
        public void setReady(boolean ready) { this.ready = ready; }

        public int getScore() { return score; }
        public void setScore(int score) { this.score = score; }

        public int getCorrectCount() { return correctCount; }
        public void setCorrectCount(int correctCount) { this.correctCount = correctCount; }

        public int getWrongCount() { return wrongCount; }
        public void setWrongCount(int wrongCount) { this.wrongCount = wrongCount; }

        public int getCurrentQuestionIndex() { return currentQuestionIndex; }
        public void setCurrentQuestionIndex(int currentQuestionIndex) { this.currentQuestionIndex = currentQuestionIndex; }

        public int getStreak() { return streak; }
        public void setStreak(int streak) { this.streak = streak; }

        public int getBestStreak() { return bestStreak; }
        public void setBestStreak(int bestStreak) { this.bestStreak = bestStreak; }

        public long getTotalResponseTimeMs() { return totalResponseTimeMs; }
        public void setTotalResponseTimeMs(long totalResponseTimeMs) { this.totalResponseTimeMs = totalResponseTimeMs; }

        public boolean isFinished() { return finished; }
        public void setFinished(boolean finished) { this.finished = finished; }

        public Long getJoinedAt() { return joinedAt; }
        public void setJoinedAt(Long joinedAt) { this.joinedAt = joinedAt; }

        public List<ArenaAnswerRecord> getAnswers() { return answers; }
        public void setAnswers(List<ArenaAnswerRecord> answers) { this.answers = answers; }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ArenaRoom {
        private String id;
        private String roomCode;
        private String quizSetId;
        private String quizTitle;
        private String level;
        private String hostUserId;
        private String hostUsername;
        private String status = "WAITING"; // WAITING, PLAYING, FINISHED
        private boolean solo;
        private int secondsPerQuestion = 20;
        private int questionCount;
        private List<ArenaQuestion> questions = new ArrayList<>();
        private Map<String, ArenaParticipant> participants = new LinkedHashMap<>();
        private Long createdAt;
        private Long startedAt;
        private Long finishedAt;
        private Long lastActivityAt;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }

        public String getRoomCode() { return roomCode; }
        public void setRoomCode(String roomCode) { this.roomCode = roomCode; }

        public String getQuizSetId() { return quizSetId; }
        public void setQuizSetId(String quizSetId) { this.quizSetId = quizSetId; }

        public String getQuizTitle() { return quizTitle; }
        public void setQuizTitle(String quizTitle) { this.quizTitle = quizTitle; }

        public String getLevel() { return level; }
        public void setLevel(String level) { this.level = level; }

        public String getHostUserId() { return hostUserId; }
        public void setHostUserId(String hostUserId) { this.hostUserId = hostUserId; }

        public String getHostUsername() { return hostUsername; }
        public void setHostUsername(String hostUsername) { this.hostUsername = hostUsername; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }

        public boolean isSolo() { return solo; }
        public void setSolo(boolean solo) { this.solo = solo; }

        public int getSecondsPerQuestion() { return secondsPerQuestion; }
        public void setSecondsPerQuestion(int secondsPerQuestion) { this.secondsPerQuestion = secondsPerQuestion; }

        public int getQuestionCount() { return questionCount; }
        public void setQuestionCount(int questionCount) { this.questionCount = questionCount; }

        public List<ArenaQuestion> getQuestions() { return questions; }
        public void setQuestions(List<ArenaQuestion> questions) { this.questions = questions; }

        public Map<String, ArenaParticipant> getParticipants() { return participants; }
        public void setParticipants(Map<String, ArenaParticipant> participants) { this.participants = participants; }

        public Long getCreatedAt() { return createdAt; }
        public void setCreatedAt(Long createdAt) { this.createdAt = createdAt; }

        public Long getStartedAt() { return startedAt; }
        public void setStartedAt(Long startedAt) { this.startedAt = startedAt; }

        public Long getFinishedAt() { return finishedAt; }
        public void setFinishedAt(Long finishedAt) { this.finishedAt = finishedAt; }

        public Long getLastActivityAt() { return lastActivityAt; }
        public void setLastActivityAt(Long lastActivityAt) { this.lastActivityAt = lastActivityAt; }
    }
}
