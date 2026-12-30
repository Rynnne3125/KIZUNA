package com.kizuna.service;

import com.kizuna.dto.request.AiSenseiEvaluateRequest;
import com.kizuna.model.UserSrsItem;
import com.kizuna.nlp.JapaneseMorphAnalyzer;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class FsrsAndKuromojiTest {

    @Test
    void fsrs5SchedulesIntradayStepsOnLapseAndGrowsStabilityOnRecall() {
        UserSrsItem item = new UserSrsItem("u1", "VOCABULARY", "v_taberu");
        long t0 = 1_700_000_000_000L;

        // First review: Again -> 10 min intraday step (learningStep=1, intervalDays=0)
        Fsrs5Scheduler.applyReview(item, 1, t0);
        assertEquals(Fsrs5Scheduler.ALGORITHM_FSRS5, item.getAlgorithm());
        assertEquals(1, item.getLearningStep());
        assertEquals(0, item.getIntervalDays());
        assertEquals(t0 + 10L * 60_000L, item.getNextReviewDate());
        assertTrue(item.isFailedQueue());

        // Second consecutive lapse -> 1 hour intraday step (learningStep=2)
        Fsrs5Scheduler.applyReview(item, 2, t0 + 10L * 60_000L);
        assertEquals(2, item.getLearningStep());
        assertEquals(t0 + 10L * 60_000L + 60L * 60_000L, item.getNextReviewDate());

        // Recall (Good) -> graduates to multi-day schedule and raises stability
        double sBefore = item.getStability();
        long tGrad = t0 + 2L * 3_600_000L;
        Fsrs5Scheduler.applyReview(item, 4, tGrad);
        assertEquals(0, item.getLearningStep());
        assertFalse(item.isFailedQueue());
        assertTrue(item.getIntervalDays() >= 1);
        assertTrue(item.getStability() > sBefore);

        // Next spaced recall after intervalDays grows stability & interval further
        double sMid = item.getStability();
        long tNext = tGrad + item.getIntervalDays() * 86_400_000L;
        Fsrs5Scheduler.applyReview(item, 4, tNext);
        assertTrue(item.getStability() > sMid);

        // Retrievability monotonically decays with elapsed time
        double r0 = Fsrs5Scheduler.retrievability(0.0, sMid);
        double rAtS = Fsrs5Scheduler.retrievability(sMid, sMid);
        double rLate = Fsrs5Scheduler.retrievability(sMid * 5.0, sMid);
        assertTrue(r0 > rAtS && rAtS > rLate);
    }

    @Test
    void kuromojiMatchesConjugatedLemmasAndCatchesParticleErrors() {
        JapaneseMorphAnalyzer analyzer = new JapaneseMorphAnalyzer();
        assertTrue(analyzer.containsTermOrLemma("昨日りんごを食べました。", "食べる"));
        assertTrue(analyzer.containsTermOrLemma("明日東京へ行きたい。", "行く"));
        assertFalse(analyzer.containsTermOrLemma("昨日りんごを食べました。", "飲む"));

        AiSenseiEvaluateRequest req = new AiSenseiEvaluateRequest();
        req.setMilestoneId("ms_minna_b06");
        req.setStudentInput("昨日りんごを食べました。");
        req.setWhitelistVocabulary(List.of("食べる", "りんご"));

        Map<String, Object> eval = SenseiLocalEvaluator.evaluate(req, "local", 15, analyzer);
        assertEquals(true, eval.get("morphAnalyzerActive"));
        @SuppressWarnings("unchecked")
        List<String> matched = (List<String>) eval.get("matchedWhitelistTerms");
        assertTrue(matched.contains("食べる"), "Conjugated 食べました should match whitelist lemma 食べる");

        // Motion verb with を particle error
        AiSenseiEvaluateRequest errReq = new AiSenseiEvaluateRequest();
        errReq.setMilestoneId("ms_minna_b05");
        errReq.setStudentInput("学校を行きました。");
        Map<String, Object> errEval = SenseiLocalEvaluator.evaluate(errReq, "local", 15, analyzer);
        @SuppressWarnings("unchecked")
        List<String> errors = (List<String>) errEval.get("particleErrors");
        assertTrue(errors.stream().anyMatch(e -> e.contains("「へ」") || e.contains("「に」")));
    }
}
