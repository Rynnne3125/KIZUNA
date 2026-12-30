package com.kizuna.service;

import com.kizuna.dto.request.AiSenseiEvaluateRequest;
import com.kizuna.nlp.JapaneseMorphAnalyzer;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Deterministic rule engine for Quest 4 Japanese sentence checks when LLMs are unavailable.
 * Uses Kuromoji morphological analysis (when provided) for lemma-aware whitelist checks
 * and POS-based particle validation.
 */
public final class SenseiLocalEvaluator {

    public static final String RULE_ENGINE_VERSION = "1.2.0";
    public static final String EVALUATION_ENGINE = "RULE_ENGINE_LOCAL";
    private static final int MAX_STUDENT_INPUT_LENGTH = 500;
    private static final Set<String> MOTION_VERBS = Set.of("行く", "来る", "帰る", "戻る", "通う");

    private SenseiLocalEvaluator() {}

    public static Map<String, Object> evaluate(
            AiSenseiEvaluateRequest req,
            String modelLabel,
            long latencyMs) {
        return evaluate(req, modelLabel, latencyMs, null);
    }

    public static Map<String, Object> evaluate(
            AiSenseiEvaluateRequest req,
            String modelLabel,
            long latencyMs,
            JapaneseMorphAnalyzer morphAnalyzer) {
        String rawInput = req.getStudentInput() == null ? "" : req.getStudentInput().trim();
        String input = rawInput.length() > MAX_STUDENT_INPUT_LENGTH
                ? rawInput.substring(0, MAX_STUDENT_INPUT_LENGTH)
                : rawInput;

        List<String> particleErrors = new ArrayList<>();
        List<String> matchedWhitelist = new ArrayList<>();

        boolean isBlank = input.isEmpty();
        boolean isTooLong = rawInput.length() > MAX_STUDENT_INPUT_LENGTH;
        boolean hasJapaneseChars = input.matches(".*[\\u3040-\\u309F\\u30A0-\\u30FF\\u4E00-\\u9FAF].*");
        boolean hasVietnameseDiacritics = input.matches(".*[À-Ỹà-ỹ].*");
        boolean hasLongLatinRun = input.matches(".*[A-Za-zÀ-ỹ]{4,}.*");
        boolean hasPoliteEnding = input.contains("です") || input.contains("ます") || input.contains("ました")
                || input.contains("ません") || input.contains("ください") || input.contains("ありがとう")
                || input.contains("おはよう") || input.contains("こんにちは") || input.contains("よろしく");

        List<JapaneseMorphAnalyzer.MorphToken> tokens = (morphAnalyzer != null && hasJapaneseChars)
                ? morphAnalyzer.analyze(input)
                : List.of();
        Set<String> inputLemmas = tokens.isEmpty()
                ? Set.of()
                : morphAnalyzer.extractLemmaSet(input);

        List<String> required = req.getRequiredKeywords() != null ? req.getRequiredKeywords() : List.of();
        boolean hasRequired = required.isEmpty() || required.stream().anyMatch(k -> {
            if (k == null || k.isBlank()) return false;
            return morphAnalyzer != null && hasJapaneseChars
                    ? morphAnalyzer.containsTermOrLemma(input, k)
                    : input.contains(k);
        });

        List<String> whitelist = req.getWhitelistVocabulary() != null ? req.getWhitelistVocabulary() : List.of();
        List<String> matchedWhitelistLemmas = new ArrayList<>();
        for (String term : whitelist) {
            if (term == null || term.isBlank()) continue;
            boolean directHit = input.contains(term);
            boolean lemmaHit = !directHit && morphAnalyzer != null && hasJapaneseChars
                    && morphAnalyzer.containsTermOrLemma(input, term);
            if ((directHit || lemmaHit) && !matchedWhitelist.contains(term)) {
                matchedWhitelist.add(term);
                if (lemmaHit) matchedWhitelistLemmas.add(term);
            }
        }

        if (isBlank) {
            particleErrors.add("Vui lòng nhập câu trả lời bằng tiếng Nhật trước khi gửi chấm.");
        } else if (!hasJapaneseChars) {
            particleErrors.add("Vui lòng nhập câu bằng chữ tiếng Nhật (Hiragana / Katakana / Kanji), tránh chỉ dùng Romaji hoặc tiếng Việt.");
        } else {
            if (isTooLong) {
                particleErrors.add("Câu trả lời vượt quá 500 ký tự nên chỉ chấm phần đầu câu.");
            }
            if (hasVietnameseDiacritics || hasLongLatinRun) {
                particleErrors.add("Phát hiện chữ tiếng Việt/Latin xen lẫn trong câu tiếng Nhật. Hãy chuyển toàn bộ sang chữ Nhật.");
            }
            if (input.contains("私わ") || input.contains("わたしわ")) {
                particleErrors.add("Lỗi trợ từ chủ đề: dùng 「は」 thay vì 「わ」 sau 「私／わたし」.");
            }
            // POS-aware checks via Kuromoji when available
            if (!tokens.isEmpty()) {
                boolean hasMotionVerb = tokens.stream().anyMatch(t -> t.isVerb() && MOTION_VERBS.contains(t.baseForm()));
                boolean hasWo = tokens.stream().anyMatch(t -> t.isParticle() && "を".equals(t.surface()));
                boolean hasHeOrNi = tokens.stream().anyMatch(t -> t.isParticle() && ("へ".equals(t.surface()) || "に".equals(t.surface())));
                if (hasMotionVerb && hasWo && !hasHeOrNi) {
                    particleErrors.add("Động từ di chuyển (行く/来る/帰る…) thường đi với trợ từ 「へ」 hoặc 「に」 chỉ đích đến thay vì 「を」.");
                }
                for (int i = 0; i < tokens.size() - 1; i++) {
                    var a = tokens.get(i);
                    var b = tokens.get(i + 1);
                    if (a.isParticle() && b.isParticle() && a.surface().equals(b.surface())
                            && Set.of("は", "が", "を", "に", "で", "へ", "の").contains(a.surface())) {
                        particleErrors.add("Phát hiện lặp trợ từ 「" + a.surface() + "」 liên tiếp không tự nhiên trong câu.");
                        break;
                    }
                }
                long particleCount = tokens.stream().filter(JapaneseMorphAnalyzer.MorphToken::isParticle).count();
                if (input.length() >= 6 && particleCount == 0
                        && !input.contains("おはよう") && !input.contains("初めまして")
                        && !input.contains("はじめまして") && !input.contains("ありがとう")
                        && !input.contains("こんにちは")) {
                    particleErrors.add("Câu còn thiếu trợ từ liên kết (như は / が / を / に / で / へ) giữa các thành phần.");
                }
            } else {
                if (input.contains("行きます") && input.contains("を") && !input.contains("へ") && !input.contains("に")) {
                    particleErrors.add("Động từ di chuyển 「行きます」 thường đi với trợ từ 「へ」 hoặc 「に」 chỉ đích đến thay vì 「を」.");
                }
                if (input.contains("はは") || input.contains("をを") || input.contains("にに") || input.contains("がが") || input.contains("でで")) {
                    particleErrors.add("Phát hiện lặp trợ từ liên tiếp không tự nhiên trong câu.");
                }
                if (input.length() >= 6 && !input.contains("は") && !input.contains("が")
                        && !input.contains("を") && !input.contains("に") && !input.contains("で")
                        && !input.contains("の") && !input.contains("へ")
                        && !input.contains("おはよう") && !input.contains("初めまして")
                        && !input.contains("はじめまして") && !input.contains("ありがとう")
                        && !input.contains("こんにちは")) {
                    particleErrors.add("Câu còn thiếu trợ từ liên kết (như は / が / を / に / で / へ) giữa các thành phần.");
                }
            }
        }

        int score;
        if (isBlank) {
            score = 0;
        } else if (!hasJapaneseChars) {
            score = 2;
        } else {
            score = 4;
            if (input.length() >= 4) score += 1;
            if (hasPoliteEnding) score += 2;
            if (hasRequired) score += 2;
            if (!matchedWhitelist.isEmpty()) score += 1;
            score -= Math.min(3, particleErrors.size() * 2);
            score = Math.max(1, Math.min(10, score));
        }

        boolean passed = !isBlank && score >= 6;
        boolean whitelistCompliant = hasJapaneseChars && (whitelist.isEmpty() || !matchedWhitelist.isEmpty() || hasRequired);

        StringBuilder feedback = new StringBuilder();
        if (isBlank) {
            feedback.append("Chưa có nội dung để đánh giá.");
        } else if (!hasJapaneseChars) {
            feedback.append("Câu trả lời chưa sử dụng ký tự tiếng Nhật. Hãy chuyển bàn phím sang Hiragana/Kanji để luyện viết.");
        } else if (passed) {
            feedback.append("Tốt lắm! Câu viết đúng sắc thái lịch sự và phù hợp ngữ cảnh cột mốc");
            if (!matchedWhitelist.isEmpty()) {
                feedback.append(" (đã vận dụng tốt từ Whitelist: ")
                        .append(String.join(", ", matchedWhitelist.subList(0, Math.min(3, matchedWhitelist.size()))))
                        .append(")");
            }
            feedback.append(".");
            if (!particleErrors.isEmpty()) {
                feedback.append(" Lưu ý nhỏ về trợ từ/cấu trúc để câu tự nhiên hơn.");
            }
        } else {
            feedback.append("Câu viết cần chỉnh sửa thêm. ");
            if (!hasRequired && !required.isEmpty()) {
                feedback.append("Hãy vận dụng mẫu câu trọng tâm [").append(String.join(" / ", required)).append("]. ");
            }
            if (!hasPoliteEnding) {
                feedback.append("Nên dùng đuôi câu lịch sự (〜です / 〜ます). ");
            }
            if (!particleErrors.isEmpty()) {
                feedback.append(particleErrors.get(0));
            }
        }

        String suggestion;
        if (isBlank || !hasJapaneseChars) {
            suggestion = (req.getSampleAnswer() != null && !req.getSampleAnswer().isBlank())
                    ? req.getSampleAnswer()
                    : "すみません、もう一度お願いします。";
        } else {
            String polished = input
                    .replace("私わ", "私は")
                    .replace("わたしわ", "わたしは")
                    .replace("はは", "は")
                    .replace("をを", "を")
                    .replace("にに", "に")
                    .replace("がが", "が")
                    .replace("でで", "で");
            if (polished.contains("行きます") && polished.contains("を") && !polished.contains("へ") && !polished.contains("に")) {
                polished = polished.replaceFirst("を", "へ");
            }
            if (!hasPoliteEnding && !polished.endsWith("です") && !polished.endsWith("ます")
                    && !polished.endsWith("です。") && !polished.endsWith("ます。")) {
                polished = polished.replaceAll("[。？！?!]+$", "") + "です。";
            } else if (!polished.endsWith("。") && !polished.endsWith("？") && !polished.endsWith("！")) {
                polished = polished + "。";
            }
            suggestion = polished;
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("milestoneId", req.getMilestoneId());
        result.put("milestoneTitle", req.getMilestoneTitle() != null && !req.getMilestoneTitle().isBlank()
                ? req.getMilestoneTitle() : (req.getMilestoneId() != null ? req.getMilestoneId() : ""));
        result.put("studentInput", input);
        result.put("evaluatedScore", score);
        result.put("passed", passed);
        result.put("whitelistCompliant", whitelistCompliant);
        result.put("matchedWhitelistTerms", matchedWhitelist);
        result.put("matchedWhitelistLemmas", matchedWhitelistLemmas);
        result.put("morphTokenCount", tokens.size());
        result.put("morphAnalyzerActive", !tokens.isEmpty() || (morphAnalyzer != null && !inputLemmas.isEmpty()));
        result.put("particleErrors", particleErrors);
        result.put("pedagogicalFeedback", feedback.toString().trim());
        result.put("naturalExpressionSuggestion", suggestion);
        result.put("model", modelLabel);
        result.put("source", "WHITELIST_FALLBACK");
        result.put("evaluationEngine", EVALUATION_ENGINE);
        result.put("ruleEngineVersion", RULE_ENGINE_VERSION);
        result.put("latencyMs", Math.max(12, latencyMs));
        result.put("status", "SUCCESS");
        return result;
    }
}
