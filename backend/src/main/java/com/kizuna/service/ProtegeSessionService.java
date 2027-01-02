package com.kizuna.service;

import com.kizuna.dto.request.AiSenseiEvaluateRequest;
import com.kizuna.nlp.JapaneseMorphAnalyzer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Protégé Effect mode (#24): "AI Bạn học cố tình sai".
 * Three roles:
 * 1) AI Peer produces a Japanese sentence with targeted VN-L1 mistakes.
 * 2) Learner acts as Sensei (classifies mistake, rewrites sentence, explains in Vietnamese).
 * 3) Deterministic Kuromoji-backed Auditor verifies both the fix and the conceptual explanation.
 */
@Service
public class ProtegeSessionService {

    public record ProtegeCase(
            String id,
            String level,
            String errorType,
            String errorTypeLabel,
            String peerName,
            String contextVi,
            String buggySentenceJp,
            String expectedSentenceJp,
            List<String> expectedKeywordsVi,
            String ruleSummaryVi
    ) {}

    private static final List<ProtegeCase> CURATED_CASES = List.of(
            new ProtegeCase(
                    "prt_motion_wo_01", "N5", "PARTICLE_MOTION_WO", "Nhầm trợ từ を với へ/に sau động từ di chuyển",
                    "Minh (AI Bạn học)", "Bạn học muốn nói: 'Ngày mai tôi đi đến Tokyo bằng tàu điện.'",
                    "明日電車で東京を行きます。", "明日電車で東京へ行きます。",
                    List.of("へ", "に", "di chuyển", "đích", "hướng", "đi"),
                    "Động từ di chuyển (行く / 来る / 帰る) đi với trợ từ 「へ」 hoặc 「に」 chỉ điểm đến, không dùng 「を」."
            ),
            new ProtegeCase(
                    "prt_wa_ga_01", "N5", "PARTICLE_WA_CONFUSION", "Gõ nhầm 「わ」 thay cho trợ từ chủ đề 「は」",
                    "Lan (AI Bạn học)", "Bạn học muốn tự giới thiệu: 'Tôi là sinh viên Việt Nam.'",
                    "私わベトナム人の学生です。", "私はベトナム人の学生です。",
                    List.of("は", "わ", "chủ đề", "trợ từ"),
                    "Khi làm trợ từ chủ đề, âm 'wa' bắt buộc viết bằng 「は」 thay vì 「わ」."
            ),
            new ProtegeCase(
                    "prt_ni_de_01", "N5", "PARTICLE_NI_DE", "Nhầm trợ từ địa điểm に (tồn tại) và で (hành động)",
                    "Huy (AI Bạn học)", "Bạn học muốn nói: 'Tôi học tiếng Nhật ở thư viện.'",
                    "図書館に日本語を勉強します。", "図書館で日本語を勉強します。",
                    List.of("で", "に", "hành động", "địa điểm", "nơi"),
                    "Dùng 「で」 để chỉ nơi diễn ra hành động (勉強する, 読む, 食べる); 「に」 dùng cho tồn tại (いる/ある) hoặc đích đến."
            ),
            new ProtegeCase(
                    "prt_false_friend_01", "N4", "FALSE_FRIEND", "Bẫy từ Hán–Việt sai nghĩa (勉強 / 手紙)",
                    "Trang (AI Bạn học)", "Bạn học muốn nói: 'Hôm qua tôi đã viết thư cho mẹ.' (lại gõ sai từ 'thư')",
                    "昨日母に紙を書きました。", "昨日母に手紙を書きました。",
                    List.of("手紙", "thư", "giấy", "紙", "hán"),
                    "「紙」(chỉ/giấy) chỉ tờ giấy; 'bức thư' phải là 「手紙」(thủ chỉ), không phải nghĩa đen 'giấy vệ sinh' như tiếng Trung."
            ),
            new ProtegeCase(
                    "prt_polite_01", "N4", "POLITENESS", "Dùng thể ngắn thân mật khi nói với giáo viên",
                    "An (AI Bạn học)", "Bạn học đang báo cáo lịch sự với thầy giáo: 'Tôi đã đọc cuốn sách này rồi.'",
                    "先生、この本を読んだ。", "先生、この本を読みました。",
                    List.of("ました", "lịch sự", "です", "ます", "thầy", "giáo viên"),
                    "Khi giao tiếp với người trên/giáo viên nên chia đuôi lịch sự 「〜ました」 thay vì thể ngắn 「〜た」."
            ),
            new ProtegeCase(
                    "prt_dup_particle_01", "N5", "PARTICLE_DUPLICATE", "Lặp trợ từ liên tiếp do sửa câu vội",
                    "Khoa (AI Bạn học)", "Bạn học muốn nói: 'Mỗi sáng tôi đều uống cà phê ở quán.'",
                    "毎朝カフェででコーヒーを飲みます。", "毎朝カフェでコーヒーを飲みます。",
                    List.of("で", "lặp", "dư", "thừa", "một"),
                    "Trong câu bị lặp trợ từ 「でで」; chỉ cần giữ một trợ từ 「で」 sau danh từ chỉ địa điểm."
            )
    );

    private final JapaneseMorphAnalyzer morphAnalyzer;
    private final PracticeLabContentService labContentService;

    public ProtegeSessionService(@Autowired(required = false) JapaneseMorphAnalyzer morphAnalyzer) {
        this(morphAnalyzer, null);
    }

    @Autowired
    public ProtegeSessionService(
            @Autowired(required = false) JapaneseMorphAnalyzer morphAnalyzer,
            @Autowired(required = false) PracticeLabContentService labContentService) {
        this.morphAnalyzer = morphAnalyzer;
        this.labContentService = labContentService;
    }

    private List<ProtegeCase> loadActiveCases() {
        if (labContentService == null) return CURATED_CASES;
        List<Map<String, Object>> dynamic = labContentService.listByKind("ERROR_DETECT");
        if (dynamic.isEmpty()) return CURATED_CASES;
        List<ProtegeCase> out = new ArrayList<>();
        for (Map<String, Object> m : dynamic) {
            String buggy = String.valueOf(m.getOrDefault("buggySentenceJp", "")).trim();
            String expected = String.valueOf(m.getOrDefault("expectedSentenceJp", "")).trim();
            if (buggy.isEmpty() || expected.isEmpty()) continue;
            out.add(new ProtegeCase(
                    String.valueOf(m.getOrDefault("id", "")),
                    String.valueOf(m.getOrDefault("level", "N5")),
                    String.valueOf(m.getOrDefault("errorType", "PARTICLE_MOTION_WO")),
                    String.valueOf(m.getOrDefault("errorTypeLabel", "Lỗi ngữ pháp / trợ từ")),
                    String.valueOf(m.getOrDefault("peerName", "AI Bạn học")),
                    String.valueOf(m.getOrDefault("contextVi", "")),
                    buggy,
                    expected,
                    toStringList(m.get("expectedKeywordsVi")),
                    String.valueOf(m.getOrDefault("ruleSummaryVi", ""))
            ));
        }
        return out.isEmpty() ? CURATED_CASES : out;
    }

    private List<String> toStringList(Object raw) {
        if (raw instanceof List<?> list) {
            return list.stream().map(String::valueOf).map(String::trim).filter(s -> !s.isEmpty()).toList();
        }
        if (raw instanceof String str && !str.isBlank()) {
            return Arrays.stream(str.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
        }
        return List.of();
    }

    public Map<String, Object> getChallenge(String errorTypeFilter, String excludeId) {
        List<ProtegeCase> activeCases = loadActiveCases();
        List<ProtegeCase> pool = activeCases.stream()
                .filter(c -> errorTypeFilter == null || errorTypeFilter.isBlank()
                        || "RANDOM".equalsIgnoreCase(errorTypeFilter)
                        || c.errorType().equalsIgnoreCase(errorTypeFilter))
                .filter(c -> excludeId == null || !c.id().equals(excludeId))
                .toList();
        if (pool.isEmpty()) pool = activeCases;

        ProtegeCase selected = pool.get(new Random().nextInt(pool.size()));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", selected.id());
        out.put("level", selected.level());
        out.put("peerName", selected.peerName());
        out.put("contextVi", selected.contextVi());
        out.put("buggySentenceJp", selected.buggySentenceJp());
        out.put("errorTypeOptions", List.of(
                Map.of("id", "PARTICLE_MOTION_WO", "label", "Trợ từ động từ di chuyển (を → へ/に)"),
                Map.of("id", "PARTICLE_WA_CONFUSION", "label", "Viết nhầm わ thay cho は"),
                Map.of("id", "PARTICLE_NI_DE", "label", "Nhầm に và で chỉ địa điểm"),
                Map.of("id", "PARTICLE_DUPLICATE", "label", "Lặp / dư trợ từ liên tiếp"),
                Map.of("id", "FALSE_FRIEND", "label", "Nhầm từ vựng / bẫy Hán–Việt"),
                Map.of("id", "POLITENESS", "label", "Sắc thái lịch sự (ます/です)")
        ));
        return out;
    }

    public Map<String, Object> auditCorrection(
            String challengeId,
            String selectedErrorType,
            String correctedSentenceJp,
            String explanationVi) {
        return auditCorrection(challengeId, selectedErrorType, correctedSentenceJp, explanationVi, null, "learner", "LEARNER");
    }

    public Map<String, Object> auditCorrection(
            String challengeId,
            String selectedErrorType,
            String correctedSentenceJp,
            String explanationVi,
            String userId,
            String username,
            String source) {
        List<ProtegeCase> activeCases = loadActiveCases();
        ProtegeCase target = activeCases.stream()
                .filter(c -> c.id().equals(challengeId))
                .findFirst()
                .orElse(activeCases.get(0));

        String cleanFix = correctedSentenceJp == null ? "" : correctedSentenceJp.trim()
                .replaceAll("[。、\\s]", "");
        String expectedClean = target.expectedSentenceJp().replaceAll("[。、\\s]", "");
        String altClean = target.expectedSentenceJp().replace("へ", "に").replaceAll("[。、\\s]", "");

        boolean typeCorrect = target.errorType().equalsIgnoreCase(selectedErrorType == null ? "" : selectedErrorType.trim());
        boolean sentenceFixed = !cleanFix.isEmpty() && (cleanFix.equals(expectedClean)
                || cleanFix.equals(altClean)
                || (target.errorType().equals("PARTICLE_MOTION_WO") && (cleanFix.contains("東京へ行") || cleanFix.contains("東京に行")))
                || (target.errorType().equals("PARTICLE_WA_CONFUSION") && cleanFix.contains("私は"))
                || (target.errorType().equals("PARTICLE_NI_DE") && cleanFix.contains("図書館で"))
                || (target.errorType().equals("FALSE_FRIEND") && cleanFix.contains("手紙"))
                || (target.errorType().equals("POLITENESS") && cleanFix.contains("読みました"))
                || (target.errorType().equals("PARTICLE_DUPLICATE") && cleanFix.contains("カフェでコーヒー") && !cleanFix.contains("でで")));

        String lowerExp = explanationVi == null ? "" : explanationVi.toLowerCase(Locale.ROOT);
        long matchedConcepts = target.expectedKeywordsVi().stream()
                .filter(k -> lowerExp.contains(k.toLowerCase(Locale.ROOT)))
                .count();
        boolean explanationOk = matchedConcepts >= 2 || (lowerExp.length() >= 18 && matchedConcepts >= 1);

        // Sanity check rewritten sentence with Kuromoji rule engine
        AiSenseiEvaluateRequest evalReq = new AiSenseiEvaluateRequest();
        evalReq.setStudentInput(correctedSentenceJp == null ? "" : correctedSentenceJp);
        Map<String, Object> localEval = SenseiLocalEvaluator.evaluate(evalReq, "protege-auditor-local", 5, morphAnalyzer);
        @SuppressWarnings("unchecked")
        List<String> newErrors = (List<String>) localEval.getOrDefault("particleErrors", List.of());

        int score = 0;
        if (typeCorrect) score += 3;
        if (sentenceFixed && newErrors.isEmpty()) score += 4;
        else if (sentenceFixed) score += 2;
        if (explanationOk) score += 3;
        else if (lowerExp.length() >= 10) score += 1;
        boolean passed = score >= 7;

        String feedbackVi;
        if (passed) {
            feedbackVi = "Tuyệt vời! Bạn đóng vai Sensei rất chuẩn: bắt đúng lỗi và giải thích rõ bản chất ngữ pháp cho " + target.peerName() + ".";
        } else {
            List<String> missing = new ArrayList<>();
            if (!typeCorrect) missing.add("xác định đúng loại lỗi (" + target.errorTypeLabel() + ")");
            if (!sentenceFixed) missing.add("sửa câu tiếng Nhật sang dạng đúng");
            if (!explanationOk) missing.add("giải thích ngắn gọn nguyên nhân bằng tiếng Việt");
            feedbackVi = "Cần chỉnh lại một chút: " + String.join(", ", missing) + ".";
        }

        String engine = morphAnalyzer != null ? "KUROMOJI_AUDITOR_LOCAL" : "RULE_AUDITOR_LOCAL";
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("challengeId", target.id());
        out.put("auditScore", score);
        out.put("passed", passed);
        out.put("typeCorrect", typeCorrect);
        out.put("sentenceFixed", sentenceFixed);
        out.put("explanationOk", explanationOk);
        out.put("expectedErrorType", target.errorType());
        out.put("expectedErrorTypeLabel", target.errorTypeLabel());
        out.put("expectedSentenceJp", target.expectedSentenceJp());
        out.put("ruleSummaryVi", target.ruleSummaryVi());
        out.put("auditorFeedbackVi", feedbackVi);
        out.put("remainingSentenceErrors", newErrors);
        out.put("auditorEngine", engine);

        if (labContentService != null) {
            Map<String, Object> evalRecord = new LinkedHashMap<>();
            evalRecord.put("category", "ERROR_DETECT");
            evalRecord.put("source", source == null ? "LEARNER" : source);
            evalRecord.put("itemId", target.id());
            evalRecord.put("itemLabel", target.buggySentenceJp());
            evalRecord.put("userId", userId == null ? "" : userId);
            evalRecord.put("username", username == null ? "learner" : username);
            evalRecord.put("userInput", correctedSentenceJp == null ? "" : correctedSentenceJp.trim());
            evalRecord.put("explanationVi", explanationVi == null ? "" : explanationVi.trim());
            evalRecord.put("score", score);
            evalRecord.put("maxScore", 10);
            evalRecord.put("passed", passed);
            evalRecord.put("feedbackVi", feedbackVi);
            evalRecord.put("engine", engine);
            labContentService.recordEvaluation(evalRecord);
        }
        return out;
    }
}
