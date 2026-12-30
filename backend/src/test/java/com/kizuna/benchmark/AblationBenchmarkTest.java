package com.kizuna.benchmark;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.dto.request.AiSenseiEvaluateRequest;
import com.kizuna.model.UserSrsItem;
import com.kizuna.nlp.JapaneseMorphAnalyzer;
import com.kizuna.service.Fsrs5Scheduler;
import com.kizuna.service.SenseiLocalEvaluator;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Reproducible ablation benchmark for Phase 4 (#17 + #19):
 * 1) Legacy Regex v1.1 (no Kuromoji) vs Kuromoji + Rule Engine v1.2 on VN-JP curated benchmark.
 * 2) SM-2 vs FSRS-5 30-day & 90-day seeded learner simulation using an independent
 *    stretched-exponential forgetting curve ground truth.
 */
class AblationBenchmarkTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final long MS_PER_DAY = 86_400_000L;

    private record BenchItem(
            String id, String split, String level, String category, String milestoneId,
            String studentInput, List<String> requiredKeywords, List<String> whitelistVocabulary,
            boolean expectedHasError, boolean expectedPassed, int expectedScore, boolean expectedWhitelistHit
    ) {}

    private record EvalMetrics(
            String engine, int count, int tp, int fp, int fn, int tn,
            double precision, double recall, double f1, double mae,
            double whitelistRecall, double avgLatencyMs, double p95LatencyMs,
            List<String> errorCases
    ) {}

    private List<BenchItem> loadBenchmark() throws Exception {
        Path path = Path.of("..", "docs", "benchmarks", "vn_jp_error_benchmark.jsonl");
        if (!Files.exists(path)) {
            path = Path.of("docs", "benchmarks", "vn_jp_error_benchmark.jsonl");
        }
        List<String> lines = Files.readAllLines(path);
        List<BenchItem> items = new ArrayList<>();
        for (String line : lines) {
            if (line.isBlank()) continue;
            JsonNode n = MAPPER.readTree(line);
            List<String> req = new ArrayList<>();
            n.path("requiredKeywords").forEach(k -> req.add(k.asText()));
            List<String> wl = new ArrayList<>();
            n.path("whitelistVocabulary").forEach(w -> wl.add(w.asText()));
            items.add(new BenchItem(
                    n.path("id").asText(),
                    n.path("split").asText(),
                    n.path("level").asText(),
                    n.path("category").asText(),
                    n.path("milestoneId").asText(),
                    n.path("studentInput").asText(),
                    req, wl,
                    n.path("expectedHasError").asBoolean(),
                    n.path("expectedPassed").asBoolean(),
                    n.path("expectedScore").asInt(),
                    n.path("expectedWhitelistHit").asBoolean()
            ));
        }
        return items;
    }

    @SuppressWarnings("unchecked")
    private EvalMetrics evaluateEngine(String name, List<BenchItem> items, JapaneseMorphAnalyzer morph) {
        int tp = 0, fp = 0, fn = 0, tn = 0;
        double absErrSum = 0.0;
        int wlExpected = 0, wlHit = 0;
        List<Double> latencies = new ArrayList<>(items.size());
        List<String> errorCases = new ArrayList<>();

        // Warm up Kuromoji once so latency reflects steady-state inference
        if (morph != null) {
            morph.analyze("私は東京へ行きます。");
        }

        for (BenchItem item : items) {
            AiSenseiEvaluateRequest req = new AiSenseiEvaluateRequest();
            req.setMilestoneId(item.milestoneId());
            req.setMilestoneTitle(item.milestoneId());
            req.setStudentInput(item.studentInput());
            req.setRequiredKeywords(item.requiredKeywords());
            req.setWhitelistVocabulary(item.whitelistVocabulary());

            long t0 = System.nanoTime();
            Map<String, Object> out = SenseiLocalEvaluator.evaluate(req, name, 0, morph);
            double elapsedMs = (System.nanoTime() - t0) / 1_000_000.0;
            latencies.add(elapsedMs);

            List<String> errs = (List<String>) out.getOrDefault("particleErrors", List.of());
            boolean predHasError = !errs.isEmpty();
            if (item.expectedHasError() && predHasError) tp++;
            else if (!item.expectedHasError() && predHasError) {
                fp++;
                errorCases.add("FP " + item.id() + " [" + item.category() + "] " + item.studentInput() + " -> " + errs);
            } else if (item.expectedHasError() && !predHasError) {
                fn++;
                errorCases.add("FN " + item.id() + " [" + item.category() + "] " + item.studentInput());
            } else tn++;

            int predScore = ((Number) out.getOrDefault("evaluatedScore", 0)).intValue();
            absErrSum += Math.abs(predScore - item.expectedScore());

            if ("CONJUGATED_WHITELIST".equals(item.category())) {
                wlExpected++;
                List<String> matched = (List<String>) out.getOrDefault("matchedWhitelistTerms", List.of());
                boolean verbMatched = item.requiredKeywords().isEmpty()
                        || item.requiredKeywords().stream().allMatch(matched::contains);
                if (verbMatched) wlHit++;
            }
        }

        Collections.sort(latencies);
        double avgLat = latencies.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
        int p95Idx = Math.min(latencies.size() - 1, (int) Math.ceil(latencies.size() * 0.95) - 1);
        double p95Lat = latencies.isEmpty() ? 0.0 : latencies.get(Math.max(0, p95Idx));
        double precision = (tp + fp) == 0 ? 0.0 : (double) tp / (tp + fp);
        double recall = (tp + fn) == 0 ? 0.0 : (double) tp / (tp + fn);
        double f1 = (precision + recall) == 0 ? 0.0 : 2 * precision * recall / (precision + recall);
        double wlRecall = wlExpected == 0 ? 0.0 : (double) wlHit / wlExpected;

        return new EvalMetrics(name, items.size(), tp, fp, fn, tn, precision, recall, f1,
                items.isEmpty() ? 0.0 : absErrSum / items.size(), wlRecall, avgLat, p95Lat, errorCases);
    }

    private Map<String, Object> simulateSrs(String algorithm, int horizonDays, int numCards, long seed) {
        Random rng = new Random(seed);
        long startMs = 1_767_000_000_000L;
        long endMs = startMs + (long) horizonDays * MS_PER_DAY;

        List<UserSrsItem> cards = new ArrayList<>(numCards);
        double[] trueStability = new double[numCards];
        double[] trueDifficulty = new double[numCards];
        long[] lastSeenMs = new long[numCards];
        int totalReviews = 0;
        int totalSuccess = 0;
        int totalLapses = 0;
        int sameDayRetries = 0;

        for (int i = 0; i < numCards; i++) {
            UserSrsItem item = new UserSrsItem("sim_user", "VOCABULARY", "card_" + i);
            item.setNextReviewDate(startMs);
            item.setLastReviewAt(startMs);
            cards.add(item);
            // Independent card-level memory strength (days) & difficulty in [0.7, 1.5]
            trueDifficulty[i] = 0.7 + rng.nextDouble() * 0.8;
            trueStability[i] = 0.9 + rng.nextDouble() * 1.4;
            lastSeenMs[i] = startMs;
        }

        // Daily study session loop across horizon
        for (int day = 0; day <= horizonDays; day++) {
            long sessionNow = startMs + (long) day * MS_PER_DAY + 12L * 3_600_000L;
            for (int i = 0; i < numCards; i++) {
                UserSrsItem item = cards.get(i);
                int guard = 0;
                while (item.getNextReviewDate() != null && item.getNextReviewDate() <= sessionNow && guard < 4) {
                    guard++;
                    long reviewTime = Math.max(sessionNow - 3_600_000L, item.getNextReviewDate());
                    if (day == 0 && guard == 1) {
                        // First exposure: seed initial review with quality based on difficulty
                        int initQ = trueDifficulty[i] < 1.1 ? 4 : 3;
                        applyAlgo(item, algorithm, initQ, reviewTime);
                        lastSeenMs[i] = reviewTime;
                        totalReviews++;
                        totalSuccess++;
                        continue;
                    }
                    double elapsedDays = Math.max(0.01, (reviewTime - lastSeenMs[i]) / (double) MS_PER_DAY);
                    // Independent stretched-exponential forgetting curve (non-FSRS formula)
                    double recallProb = Math.exp(-Math.pow(elapsedDays / Math.max(0.25, trueStability[i]), 0.85));
                    boolean recalled = rng.nextDouble() < recallProb;
                    int q;
                    if (recalled) {
                        totalSuccess++;
                        double boost = (recallProb < 0.7 ? 2.1 : 1.75) / trueDifficulty[i];
                        trueStability[i] = Math.min(180.0, trueStability[i] * Math.max(1.25, boost));
                        q = recallProb > 0.85 ? 5 : 4;
                    } else {
                        totalLapses++;
                        trueStability[i] = Math.max(0.5, trueStability[i] * 0.45);
                        q = 1;
                    }
                    long prevNext = item.getNextReviewDate();
                    applyAlgo(item, algorithm, q, reviewTime);
                    lastSeenMs[i] = reviewTime;
                    totalReviews++;
                    if (!recalled && (item.getNextReviewDate() - reviewTime) < MS_PER_DAY && prevNext <= endMs) {
                        sameDayRetries++;
                        // Model immediate in-session relearning exposure when rescheduled within the same day
                        trueStability[i] = Math.max(0.8, trueStability[i] * 1.35);
                        long retryTime = Math.min(sessionNow + 15L * 60_000L, item.getNextReviewDate());
                        applyAlgo(item, algorithm, 4, retryTime);
                        lastSeenMs[i] = retryTime;
                        totalReviews++;
                        totalSuccess++;
                    }
                }
            }
        }

        // Measure final true retention across all 200 cards at end of horizon
        double finalRetentionSum = 0.0;
        for (int i = 0; i < numCards; i++) {
            double elapsedEnd = Math.max(0.0, (endMs - lastSeenMs[i]) / (double) MS_PER_DAY);
            finalRetentionSum += Math.exp(-Math.pow(elapsedEnd / Math.max(0.25, trueStability[i]), 0.85));
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("algorithm", algorithm);
        summary.put("horizonDays", horizonDays);
        summary.put("avgFinalRetentionPct", round1((finalRetentionSum / numCards) * 100.0));
        summary.put("avgReviewsPerCard", round2((double) totalReviews / numCards));
        summary.put("reviewRecallRatePct", round1(totalReviews == 0 ? 0 : (double) totalSuccess / totalReviews * 100.0));
        summary.put("totalLapses", totalLapses);
        summary.put("sameDayRetryCount", sameDayRetries);
        return summary;
    }

    private void applyAlgo(UserSrsItem item, String algorithm, int q, long nowMs) {
        if (Fsrs5Scheduler.ALGORITHM_SM2.equals(algorithm)) {
            item.setAlgorithm(Fsrs5Scheduler.ALGORITHM_SM2);
            double ef = item.getEaseFactor() + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
            if (ef < 1.3) ef = 1.3;
            item.setEaseFactor(ef);
            int rep = item.getRepetitionLevel();
            int interval;
            if (q < 3) {
                rep = 0;
                interval = 1;
                item.setFailedCount(item.getFailedCount() + 1);
            } else {
                if (rep == 0) interval = 1;
                else if (rep == 1) interval = 6;
                else interval = (int) Math.round(item.getIntervalDays() * ef);
                rep++;
            }
            item.setRepetitionLevel(rep);
            item.setIntervalDays(interval);
            item.setLastReviewAt(nowMs);
            item.setNextReviewDate(nowMs + (long) interval * MS_PER_DAY);
            item.setLastReviewQuality(q);
        } else {
            Fsrs5Scheduler.applyReview(item, q, nowMs);
        }
    }

    private double round1(double v) { return Math.round(v * 10.0) / 10.0; }
    private double round2(double v) { return Math.round(v * 100.0) / 100.0; }

    @Test
    void runFullPhase4AblationSuite() throws Exception {
        List<BenchItem> all = loadBenchmark();
        List<BenchItem> testSplit = all.stream().filter(i -> "test".equals(i.split())).toList();
        assertTrue(all.size() >= 60, "Expected at least 60 curated benchmark sentences");
        assertTrue(testSplit.size() >= 40, "Expected at least 40 test-split sentences");

        JapaneseMorphAnalyzer morph = new JapaneseMorphAnalyzer();
        EvalMetrics legacyTest = evaluateEngine("REGEX_V1_1", testSplit, null);
        EvalMetrics kuromojiTest = evaluateEngine("KUROMOJI_RULE_V1_2", testSplit, morph);

        System.out.println("=== NLP BENCHMARK (TEST SPLIT n=" + testSplit.size() + ", TOTAL n=" + all.size() + ") ===");
        for (EvalMetrics m : List.of(legacyTest, kuromojiTest)) {
            System.out.printf(Locale.US,
                    "%s | TP=%d FP=%d FN=%d TN=%d | P=%.3f R=%.3f F1=%.3f | ScoreMAE=%.3f | WL_LemmaRecall=%.3f | AvgLat=%.3fms P95=%.3fms%n",
                    m.engine(), m.tp(), m.fp(), m.fn(), m.tn(),
                    m.precision(), m.recall(), m.f1(), m.mae(), m.whitelistRecall(),
                    m.avgLatencyMs(), m.p95LatencyMs());
        }
        System.out.println("--- KUROMOJI_RULE_V1_2 ERROR CASES ---");
        kuromojiTest.errorCases().forEach(System.out::println);

        System.out.println("=== SRS SIMULATION (200 cards, seed=42, stretched-exponential ground truth) ===");
        for (int horizon : List.of(30, 90)) {
            Map<String, Object> sm2 = simulateSrs(Fsrs5Scheduler.ALGORITHM_SM2, horizon, 200, 42L);
            Map<String, Object> fsrs = simulateSrs(Fsrs5Scheduler.ALGORITHM_FSRS5, horizon, 200, 42L);
            System.out.println(sm2);
            System.out.println(fsrs);
        }

        // Regression sanity guards (Kuromoji must beat or match legacy whitelist lemma recall and F1)
        assertTrue(kuromojiTest.whitelistRecall() > legacyTest.whitelistRecall(),
                "Kuromoji v1.2 should outperform legacy regex on conjugated whitelist recall");
        assertTrue(kuromojiTest.f1() >= legacyTest.f1(),
                "Kuromoji v1.2 should achieve F1 >= legacy regex on test split");
    }
}
