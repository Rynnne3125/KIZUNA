package com.kizuna.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.kizuna.dto.request.AiLessonChallengeRequest;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Pure prompt-building, JSON normalization, and curriculum-grounded fallback generator
 * for A.I. Lesson Challenges.
 */
final class AiLessonChallengeBuilder {

    private AiLessonChallengeBuilder() {}

    static String normalizeDifficulty(String raw) {
        if (raw == null || raw.isBlank()) return "MEDIUM";
        String up = raw.trim().toUpperCase(Locale.ROOT);
        return switch (up) {
            case "EASY", "MEDIUM", "HARD" -> up;
            default -> "MEDIUM";
        };
    }

    static String buildPrompt(
            String kind,
            String level,
            String bookName,
            String unitTitle,
            String difficulty,
            int questionCount,
            boolean allowOutOfLevel,
            List<AiLessonChallengeRequest.LessonItemPayload> items) {
        StringBuilder itemsList = new StringBuilder();
        for (int i = 0; i < items.size(); i++) {
            var it = items.get(i);
            itemsList.append(i + 1).append(". ")
                    .append(AiRuntimeService.sanitizeUntrusted(safeStr(it.getTerm(), ""), 120));
            if (it.getReading() != null && !it.getReading().isBlank() && !it.getReading().equals(it.getTerm())) {
                itemsList.append(" [").append(AiRuntimeService.sanitizeUntrusted(it.getReading(), 120)).append("]");
            }
            if (it.getMeaning() != null && !it.getMeaning().isBlank()) {
                itemsList.append(" — ").append(AiRuntimeService.sanitizeUntrusted(it.getMeaning(), 200));
            }
            if (it.getExampleJp() != null && !it.getExampleJp().isBlank()) {
                itemsList.append(" | VD: ").append(AiRuntimeService.sanitizeUntrusted(it.getExampleJp(), 240));
            }
            itemsList.append("\n");
        }

        String difficultyRule = switch (difficulty) {
            case "EASY" -> "ĐỘ KHÓ DỄ (EASY): Câu hỏi rõ ràng, câu đơn ngắn, tập trung nhận diện nghĩa, cách đọc hoặc điền khuyết trực tiếp các mục trong bài. Đáp án nhiễu khác biệt rõ ràng.";
            case "HARD" -> "ĐỘ KHÓ KHÓ (HARD): Câu hỏi nâng cao chuẩn JLPT, câu phức/hội thoại tự nhiên, có bẫy từ gần nghĩa hoặc sắc thái ngữ pháp tinh tế, kết hợp câu hỏi suy luận dựa trên đoạn văn ngắn.";
            default -> "ĐỘ KHÓ TRUNG BÌNH (MEDIUM): Câu hỏi điền khuyết ngữ cảnh đời sống, chọn cách dùng đúng và phân biệt sắc thái giữa các mục trong bài, có đáp án nhiễu hợp lý.";
        };

        String vocabRule = allowOutOfLevel
                ? "TỪ VỰNG NGOÀI TRÌNH ĐỘ: ĐƯỢC PHÉP lồng ghép thêm từ vựng/cụm từ giao tiếp thực tế hoặc cao hơn trình độ " + level + " để tăng độ thử thách, nhưng PHẢI chú thích ngắn gọn nghĩa của từ ngoài trình độ trong explanationVi."
                : "TỪ VỰNG TRONG TRÌNH ĐỘ (NGHIÊM NGẶT): CHỈ sử dụng từ vựng và Hán tự thuộc trình độ " + level + " trở xuống và danh sách bài học bên dưới. KHÔNG dùng từ hiếm hoặc vượt quá " + level + ".";

        String domainLabel = "GRAMMAR".equals(kind) ? "NGỮ PHÁP" : "TỪ VỰNG";

        return "Hãy tạo một bộ bài tập trắc nghiệm A.I. Challenge môn "
                + domainLabel + " trình độ " + level + " từ nội dung bài học dưới đây.\n\n"
                + "<lesson_meta>\n"
                + "- Giáo trình: " + AiRuntimeService.sanitizeUntrusted(safeStr(bookName, "KIZUNA"), 160) + "\n"
                + "- Bài học: " + AiRuntimeService.sanitizeUntrusted(safeStr(unitTitle, level), 200) + "\n"
                + "</lesson_meta>\n"
                + "- Số lượng câu hỏi BẮT BUỘC: ĐÚNG " + questionCount + " câu trắc nghiệm (mỗi câu ĐÚNG 4 phương án trong mảng options, chỉ 1 đáp án đúng, correctIndex từ 0 đến 3).\n"
                + "- " + difficultyRule + "\n"
                + "- " + vocabRule + "\n\n"
                + "Yêu cầu bổ sung:\n"
                + "- Tạo 1 đoạn văn tiếng Nhật ngắn (readingPassageJp, 3-5 câu) và bản dịch Việt (readingPassageVi) lồng ghép tự nhiên các mục trọng tâm của bài học (2-3 câu cuối trong bộ câu hỏi có thể hỏi bám vào đoạn văn này; các câu còn lại là câu độc lập đa dạng: điền khuyết （　　）, chọn nghĩa/cách dùng đúng, tìm câu đúng ngữ cảnh).\n"
                + "- Mỗi câu phải có explanationVi giải thích súc tích bằng tiếng Việt (1-2 câu) lý do đáp án đúng và nghĩa câu.\n"
                + "- Trả về JSON hợp lệ đúng schema.\n\n"
                + "<lesson_items>\n" + itemsList + "</lesson_items>";
    }

    static List<Map<String, Object>> normalizeQuestions(JsonNode questionsNode, int limit) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (questionsNode == null || !questionsNode.isArray()) return out;

        int idx = 1;
        for (JsonNode q : questionsNode) {
            if (out.size() >= limit) break;
            String questionJp = q.path("questionJp").asText("").trim();
            JsonNode optsNode = q.path("options");
            List<String> options = new ArrayList<>();
            if (optsNode.isArray()) {
                for (JsonNode o : optsNode) {
                    String text = o.asText("").trim();
                    if (!text.isEmpty()) options.add(text);
                }
            }
            if (questionJp.isEmpty() || options.size() < 4) continue;
            if (options.size() > 4) options = options.subList(0, 4);

            int correctIdx = q.path("correctIndex").asInt(0);
            if (correctIdx < 0 || correctIdx >= 4) correctIdx = 0;

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", safeStr(q.path("id").asText(""), "aiq_" + idx));
            item.put("questionType", safeStr(q.path("questionType").asText(""), "CLOZE"));
            item.put("questionJp", questionJp);
            item.put("contextVi", q.path("contextVi").asText(""));
            item.put("options", options);
            item.put("correctIndex", correctIdx);
            item.put("targetItem", q.path("targetItem").asText(""));
            item.put("explanationVi", safeStr(q.path("explanationVi").asText(""), "Hãy xem lại nghĩa và cách dùng của mục kiến thức trọng tâm trong bài."));
            out.add(item);
            idx++;
        }
        return out;
    }

    static List<Map<String, Object>> buildFallbackQuestions(
            String kind,
            String difficulty,
            int count,
            List<AiLessonChallengeRequest.LessonItemPayload> items,
            int startOffset) {
        List<Map<String, Object>> result = new ArrayList<>();
        if (items.isEmpty()) return result;

        List<String> meaningPool = new ArrayList<>();
        List<String> termPool = new ArrayList<>();
        for (var it : items) {
            if (it.getMeaning() != null && !it.getMeaning().isBlank()) meaningPool.add(it.getMeaning().trim());
            if (it.getTerm() != null && !it.getTerm().isBlank()) termPool.add(it.getTerm().trim());
        }
        List<String> defaultDistractors = List.of("Công việc", "Học tập", "Thời gian", "Địa điểm", "Kế hoạch", "Cảm xúc");

        for (int i = 0; i < count; i++) {
            var target = items.get((startOffset + i) % items.size());
            String term = safeStr(target.getTerm(), "日本語");
            String reading = safeStr(target.getReading(), "");
            String meaning = safeStr(target.getMeaning(), "Nghĩa của " + term);
            String exampleJp = safeStr(target.getExampleJp(), "");
            String exampleVi = safeStr(target.getExampleVi(), "");

            boolean useCloze = (!exampleJp.isEmpty() && exampleJp.contains(term) && (!"EASY".equals(difficulty) || i % 2 == 1));
            String questionJp;
            String correctAnswer;
            List<String> pool;
            String qType;

            if (useCloze) {
                qType = "CLOZE";
                questionJp = exampleJp.replace(term, "（　　　）");
                correctAnswer = term;
                pool = termPool;
            } else if ("GRAMMAR".equals(kind)) {
                qType = "USAGE";
                questionJp = !exampleJp.isEmpty()
                        ? "Chọn ý nghĩa đúng của mẫu 「" + term + "」 trong câu: " + exampleJp
                        : "Mẫu ngữ pháp 「" + term + "」 có ý nghĩa nào sau đây?";
                correctAnswer = meaning;
                pool = meaningPool;
            } else {
                qType = "MEANING";
                questionJp = !reading.isEmpty() && !reading.equals(term)
                        ? "Từ 「" + term + "（" + reading + "）」 có nghĩa là gì?"
                        : "Từ 「" + term + "」 có nghĩa là gì?";
                correctAnswer = meaning;
                pool = meaningPool;
            }

            LinkedHashSet<String> optSet = new LinkedHashSet<>();
            optSet.add(correctAnswer);
            for (int k = 0; k < pool.size() && optSet.size() < 4; k++) {
                String cand = pool.get((i + k * 2 + 1) % pool.size());
                if (!cand.equalsIgnoreCase(correctAnswer)) optSet.add(cand);
            }
            for (String d : defaultDistractors) {
                if (optSet.size() >= 4) break;
                if (!d.equalsIgnoreCase(correctAnswer)) optSet.add(d);
            }

            List<String> options = new ArrayList<>(optSet);
            Collections.rotate(options, (i + 1) % options.size());
            int correctIndex = options.indexOf(correctAnswer);

            Map<String, Object> q = new LinkedHashMap<>();
            q.put("id", "fb_q_" + (startOffset + i + 1));
            q.put("questionType", qType);
            q.put("questionJp", questionJp);
            q.put("contextVi", exampleVi);
            q.put("options", options);
            q.put("correctIndex", Math.max(0, correctIndex));
            q.put("targetItem", term);
            q.put("explanationVi", "「" + term + "」" + (!reading.isEmpty() && !reading.equals(term) ? " (" + reading + ")" : "")
                    + " mang nghĩa: " + meaning + (!exampleVi.isEmpty() ? ". Ví dụ: " + exampleVi : "."));
            result.add(q);
        }
        return result;
    }

    private static String safeStr(String value, String fallback) {
        if (value != null && !value.isBlank()) return value;
        return fallback != null ? fallback : "";
    }
}
