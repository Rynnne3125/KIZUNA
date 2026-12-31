package com.kizuna.model;

public class UserSrsItem {
    private String id; // Format: {userId}_{itemId}
    private String userId;
    private String itemType; // VOCABULARY, KANJI, GRAMMAR
    private String itemId;
    private int repetitionLevel = 0;
    private int intervalDays = 1;
    private double easeFactor = 2.5;
    private Long nextReviewDate;
    private int failedCount = 0;
    private boolean isFailedQueue = false;
    private int lastReviewQuality = 0;
    // FSRS-5 DSR parameters (backward-compatible defaults alongside SM-2 fields)
    private String algorithm = "FSRS5";
    private double difficulty = 0.0;
    private double stability = 0.0;
    private double retrievability = 0.0;
    private int learningStep = 0;
    private Long lastReviewAt;
    // Optional learner-saved card metadata snapshot for unified HomePage SRS review
    private String source; // SAVED, UNLEARNED, KNOWLEDGE_GRAPH, IMMERSION
    private String title;
    private String subtitle;
    private String meaningVi;
    private String exampleJp;
    private String exampleVi;
    private String level;
    private Long createdAt;

    public UserSrsItem() {}

    public UserSrsItem(String userId, String itemType, String itemId) {
        this.id = userId + "_" + itemId;
        this.userId = userId;
        this.itemType = itemType;
        this.itemId = itemId;
        this.nextReviewDate = System.currentTimeMillis() + 86400000L; // Next day
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getItemType() { return itemType; }
    public void setItemType(String itemType) { this.itemType = itemType; }

    public String getItemId() { return itemId; }
    public void setItemId(String itemId) { this.itemId = itemId; }

    public int getRepetitionLevel() { return repetitionLevel; }
    public void setRepetitionLevel(int repetitionLevel) { this.repetitionLevel = repetitionLevel; }

    public int getIntervalDays() { return intervalDays; }
    public void setIntervalDays(int intervalDays) { this.intervalDays = intervalDays; }

    public double getEaseFactor() { return easeFactor; }
    public void setEaseFactor(double easeFactor) { this.easeFactor = easeFactor; }

    public Long getNextReviewDate() { return nextReviewDate; }
    public void setNextReviewDate(Long nextReviewDate) { this.nextReviewDate = nextReviewDate; }

    public int getFailedCount() { return failedCount; }
    public void setFailedCount(int failedCount) { this.failedCount = failedCount; }

    public boolean isFailedQueue() { return isFailedQueue; }
    public void setFailedQueue(boolean failedQueue) { isFailedQueue = failedQueue; }

    public int getLastReviewQuality() { return lastReviewQuality; }
    public void setLastReviewQuality(int lastReviewQuality) { this.lastReviewQuality = lastReviewQuality; }

    public String getAlgorithm() { return algorithm; }
    public void setAlgorithm(String algorithm) { this.algorithm = algorithm; }

    public double getDifficulty() { return difficulty; }
    public void setDifficulty(double difficulty) { this.difficulty = difficulty; }

    public double getStability() { return stability; }
    public void setStability(double stability) { this.stability = stability; }

    public double getRetrievability() { return retrievability; }
    public void setRetrievability(double retrievability) { this.retrievability = retrievability; }

    public int getLearningStep() { return learningStep; }
    public void setLearningStep(int learningStep) { this.learningStep = learningStep; }

    public Long getLastReviewAt() { return lastReviewAt; }
    public void setLastReviewAt(Long lastReviewAt) { this.lastReviewAt = lastReviewAt; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getSubtitle() { return subtitle; }
    public void setSubtitle(String subtitle) { this.subtitle = subtitle; }

    public String getMeaningVi() { return meaningVi; }
    public void setMeaningVi(String meaningVi) { this.meaningVi = meaningVi; }

    public String getExampleJp() { return exampleJp; }
    public void setExampleJp(String exampleJp) { this.exampleJp = exampleJp; }

    public String getExampleVi() { return exampleVi; }
    public void setExampleVi(String exampleVi) { this.exampleVi = exampleVi; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public Long getCreatedAt() { return createdAt; }
    public void setCreatedAt(Long createdAt) { this.createdAt = createdAt; }
}
