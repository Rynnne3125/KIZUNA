package com.kizuna.service;

import com.kizuna.model.UserSrsItem;

/**
 * FSRS-5 (Free Spaced Repetition Scheduler) DSR model implementation with intraday learning steps
 * for forgotten cards (10 min -> 1 hour before graduating to multi-day intervals).
 *
 * Uses the standard 19 default FSRS-5 weights w[0..18] and target retention 0.90.
 */
public final class Fsrs5Scheduler {

    public static final String ALGORITHM_FSRS5 = "FSRS5";
    public static final String ALGORITHM_SM2 = "SM2";

    private static final double TARGET_RETENTION = 0.90;
    private static final double DECAY = -0.5;
    private static final double FACTOR = 19.0 / 81.0;
    private static final long MS_PER_DAY = 86_400_000L;
    private static final long MS_STEP_10_MIN = 10L * 60_000L;
    private static final long MS_STEP_1_HOUR = 60L * 60_000L;
    private static final int MAX_INTERVAL_DAYS = 36500;

    // Canonical FSRS-5 default parameter vector (w0..w18)
    private static final double[] W = {
            0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046,
            1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315,
            2.9898, 0.51655, 0.6621
    };

    private Fsrs5Scheduler() {}

    /**
     * Maps KIZUNA 0..5 review quality to FSRS rating (1=Again, 2=Hard, 3=Good, 4=Easy).
     */
    public static int mapQualityToRating(int quality) {
        if (quality < 3) return 1; // Again
        if (quality == 3) return 2; // Hard
        if (quality == 4) return 3; // Good
        return 4; // Easy (quality == 5)
    }

    public static double retrievability(double elapsedDays, double stability) {
        if (stability <= 0.0) return 0.0;
        double safeElapsed = Math.max(0.0, elapsedDays);
        return Math.pow(1.0 + FACTOR * safeElapsed / stability, DECAY);
    }

    public static int intervalDaysFromStability(double stability) {
        if (stability <= 0.0) return 1;
        double raw = (stability / FACTOR) * (Math.pow(TARGET_RETENTION, 1.0 / DECAY) - 1.0);
        return (int) Math.max(1, Math.min(MAX_INTERVAL_DAYS, Math.round(raw)));
    }

    private static double clampDifficulty(double d) {
        return Math.max(1.0, Math.min(10.0, d));
    }

    private static double initialDifficulty(int rating) {
        return clampDifficulty(W[4] - Math.exp(W[5] * (rating - 1)) + 1.0);
    }

    private static double nextDifficulty(double d, int rating) {
        double deltaD = -W[6] * (rating - 3);
        double dPrime = d + deltaD * (10.0 - d) / 9.0;
        double d0Easy = initialDifficulty(4);
        return clampDifficulty(W[7] * d0Easy + (1.0 - W[7]) * dPrime);
    }

    public static void applyReview(UserSrsItem item, int quality, long nowMs) {
        int rating = mapQualityToRating(quality);
        item.setAlgorithm(ALGORITHM_FSRS5);

        double prevD = item.getDifficulty() > 0.0 ? item.getDifficulty() : 0.0;
        double prevS = item.getStability() > 0.0 ? item.getStability() : 0.0;
        long lastReview = item.getLastReviewAt() != null ? item.getLastReviewAt() : nowMs;
        double elapsedDays = Math.max(0.0, (nowMs - lastReview) / (double) MS_PER_DAY);

        double newD;
        double newS;
        long nextDelayMs;
        int nextIntervalDays;

        if (item.getRepetitionLevel() == 0 && prevS <= 0.0) {
            // New card
            newD = initialDifficulty(rating);
            newS = Math.max(0.1, W[rating - 1]);
        } else {
            double r = retrievability(elapsedDays, Math.max(0.1, prevS));
            newD = nextDifficulty(prevD > 0.0 ? prevD : initialDifficulty(3), rating);
            if (rating == 1) {
                // Forget / lapse stability formula
                newS = Math.max(0.1, Math.min(prevS,
                        W[11] * Math.pow(newD, -W[12]) * (Math.pow(prevS + 1.0, W[13]) - 1.0)
                                * Math.exp(W[14] * (1.0 - r))));
            } else {
                // Recall stability formula
                double hardPenalty = (rating == 2) ? W[15] : 1.0;
                double easyBonus = (rating == 4) ? W[16] : 1.0;
                double growth = 1.0 + Math.exp(W[8])
                        * (11.0 - newD)
                        * Math.pow(Math.max(0.1, prevS), -W[9])
                        * (Math.exp(W[10] * (1.0 - r)) - 1.0)
                        * hardPenalty
                        * easyBonus;
                newS = Math.max(0.1, prevS * growth);
            }
        }

        if (rating == 1) {
            // Intraday learning step so forgotten cards return within the same study session.
            int nextStep = item.getLearningStep() < 1 ? 1 : 2;
            item.setLearningStep(nextStep);
            item.setRepetitionLevel(0);
            item.setFailedCount(item.getFailedCount() + 1);
            item.setFailedQueue(true);
            nextIntervalDays = 0;
            nextDelayMs = nextStep == 1 ? MS_STEP_10_MIN : MS_STEP_1_HOUR;
        } else if (item.getLearningStep() > 0 && rating == 2) {
            item.setLearningStep(2);
            item.setFailedQueue(false);
            nextIntervalDays = 0;
            nextDelayMs = MS_STEP_1_HOUR;
        } else {
            item.setLearningStep(0);
            item.setFailedQueue(false);
            item.setRepetitionLevel(item.getRepetitionLevel() + 1);
            nextIntervalDays = intervalDaysFromStability(newS);
            nextDelayMs = (long) nextIntervalDays * MS_PER_DAY;
        }

        item.setDifficulty(Math.round(newD * 1000.0) / 1000.0);
        item.setStability(Math.round(newS * 1000.0) / 1000.0);
        item.setRetrievability(rating == 1 ? 0.0 : Math.round(retrievability(0.0, newS) * 1000.0) / 1000.0);
        item.setIntervalDays(nextIntervalDays);
        item.setLastReviewAt(nowMs);
        item.setNextReviewDate(nowMs + nextDelayMs);
        item.setLastReviewQuality(quality);
    }
}
