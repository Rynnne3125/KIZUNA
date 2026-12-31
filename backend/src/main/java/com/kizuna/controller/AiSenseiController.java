package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.dto.request.AiAppealCreateRequest;
import com.kizuna.dto.request.AiExamExplainRequest;
import com.kizuna.dto.request.AiLessonChallengeRequest;
import com.kizuna.dto.request.AiRoleplayTurnRequest;
import com.kizuna.dto.request.AiSampleDialogueRequest;
import com.kizuna.dto.request.AiSenseiEvaluateRequest;
import com.kizuna.dto.request.DailyQuestGenerateRequest;
import com.kizuna.model.AiAuditEntry;
import com.kizuna.model.GrammarItem;
import com.kizuna.model.VocabularyItem;
import com.kizuna.repository.AiAuditRepository;
import com.kizuna.repository.CurriculumRepository;
import com.kizuna.repository.SystemSettingsRepository;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.AiDailyQuestService;
import com.kizuna.service.AiRuntimeService;
import com.kizuna.service.RoleplaySessionService;
import com.kizuna.service.SampleDialogueService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/ai")
public class AiSenseiController {

    private final AiRuntimeService aiRuntimeService;
    private final RoleplaySessionService roleplaySessionService;
    private final SampleDialogueService sampleDialogueService;
    private final AiDailyQuestService aiDailyQuestService;
    private final AiAuditRepository aiAuditRepository;
    private final CurriculumRepository curriculumRepository;
    private final SystemSettingsRepository systemSettingsRepository;

    public AiSenseiController(AiRuntimeService aiRuntimeService,
                              RoleplaySessionService roleplaySessionService,
                              SampleDialogueService sampleDialogueService,
                              AiDailyQuestService aiDailyQuestService,
                              AiAuditRepository aiAuditRepository,
                              CurriculumRepository curriculumRepository,
                              SystemSettingsRepository systemSettingsRepository) {
        this.aiRuntimeService = aiRuntimeService;
        this.roleplaySessionService = roleplaySessionService;
        this.sampleDialogueService = sampleDialogueService;
        this.aiDailyQuestService = aiDailyQuestService;
        this.aiAuditRepository = aiAuditRepository;
        this.curriculumRepository = curriculumRepository;
        this.systemSettingsRepository = systemSettingsRepository;
    }

    private boolean isAiSenseiActive() {
        boolean sysEnabled = systemSettingsRepository == null || systemSettingsRepository.getSettings().isAiSenseiEnabled();
        boolean runtimeEnabled = aiRuntimeService == null || aiRuntimeService.getConfig().isSenseiEnabled();
        return sysEnabled && runtimeEnabled;
    }

    /**
     * Sinh bộ 3 Nhiệm vụ ngày (Daily Quest) từ tiến độ học tập user_progress qua Gemini API (cache theo ngày).
     */
    @PostMapping("/daily-quest/generate")
    public ResponseEntity<ApiResponse<Map<String, Object>>> generateDailyQuest(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody DailyQuestGenerateRequest request) {
        if (principal != null) {
            request.setUserId(principal.getId());
        }
        Map<String, Object> bundle = aiDailyQuestService.generateOrGetDailyQuests(request);
        return ResponseEntity.ok(ApiResponse.success("Đã sẵn sàng nhiệm vụ ngày hôm nay", bundle));
    }

    /**
     * Stage 3 (P2): Chấm câu tiếng Nhật viết tự do của học viên tại Quest 4 dựa theo Whitelist từ vựng & ngữ pháp của cột mốc.
     */
    @PostMapping("/sensei/evaluate")
    public ResponseEntity<ApiResponse<Map<String, Object>>> evaluateSentence(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiSenseiEvaluateRequest request) {
        if (!isAiSenseiActive()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(ApiResponse.error("Tính năng chấm viết câu AI Sensei Quest 4 hiện đang tạm tắt bởi Quản trị viên."));
        }

        // Tự động bổ sung Whitelist từ kho giáo trình nếu client gửi lên thiếu
        if (request.getMilestoneId() != null && !request.getMilestoneId().isBlank()) {
            if (request.getWhitelistVocabulary() == null || request.getWhitelistVocabulary().isEmpty()) {
                List<String> vocabTerms = curriculumRepository.getVocabularyByMilestoneId(request.getMilestoneId())
                        .stream()
                        .map(VocabularyItem::getTerm)
                        .filter(t -> t != null && !t.isBlank())
                        .limit(40)
                        .toList();
                request.setWhitelistVocabulary(vocabTerms);
            }
            if (request.getWhitelistGrammar() == null || request.getWhitelistGrammar().isEmpty()) {
                List<String> grammarPatterns = curriculumRepository.getGrammarByMilestoneId(request.getMilestoneId())
                        .stream()
                        .map(GrammarItem::getPattern)
                        .filter(p -> p != null && !p.isBlank())
                        .limit(15)
                        .toList();
                request.setWhitelistGrammar(grammarPatterns);
            }
        }

        String userId = principal != null ? principal.getId() : null;
        Map<String, Object> evaluation = aiRuntimeService.evaluateSenseiSentence(request, null, userId);
        return ResponseEntity.ok(ApiResponse.success("AI Sensei đã hoàn tất chấm bài viết", evaluation));
    }

    /**
     * Multi-turn stateful roleplay (Quest 4 Beta): tracks completed communication goals across up to 6 turns
     * and responds dynamically to what the learner wrote.
     */
    @PostMapping("/sensei/roleplay-turn")
    public ResponseEntity<ApiResponse<Map<String, Object>>> processRoleplayTurn(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiRoleplayTurnRequest request) {
        if (!isAiSenseiActive()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(ApiResponse.error("Tính năng AI Sensei Quest 4 hiện đang tạm tắt bởi Quản trị viên."));
        }
        if (request.getMilestoneId() != null && !request.getMilestoneId().isBlank()) {
            if (request.getWhitelistVocabulary() == null || request.getWhitelistVocabulary().isEmpty()) {
                List<String> vocabTerms = curriculumRepository.getVocabularyByMilestoneId(request.getMilestoneId())
                        .stream().map(VocabularyItem::getTerm).filter(t -> t != null && !t.isBlank()).limit(40).toList();
                request.setWhitelistVocabulary(vocabTerms);
            }
            if (request.getWhitelistGrammar() == null || request.getWhitelistGrammar().isEmpty()) {
                List<String> grammarPatterns = curriculumRepository.getGrammarByMilestoneId(request.getMilestoneId())
                        .stream().map(GrammarItem::getPattern).filter(p -> p != null && !p.isBlank()).limit(15).toList();
                request.setWhitelistGrammar(grammarPatterns);
            }
        }
        String userId = principal != null ? principal.getId() : null;
        Map<String, Object> turnResult = roleplaySessionService.processTurn(request, userId);
        return ResponseEntity.ok(ApiResponse.success("Đã phản hồi lượt hội thoại", turnResult));
    }

    /**
     * Generates or returns a cached 2-speaker sample Japanese dialogue grounded in the milestone's
     * vocabulary and grammar so learners can listen before practicing 1-on-1 roleplay.
     */
    @PostMapping("/sensei/sample-dialogue")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getSampleDialogue(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiSampleDialogueRequest request) {
        if (!isAiSenseiActive()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(ApiResponse.error("Tính năng hội thoại mẫu hiện đang tạm tắt."));
        }
        List<VocabularyItem> vocabItems = curriculumRepository.getVocabularyByMilestoneId(request.getMilestoneId());
        List<GrammarItem> grammarItems = curriculumRepository.getGrammarByMilestoneId(request.getMilestoneId());
        if (request.getVocabulary() == null || request.getVocabulary().isEmpty()) {
            request.setVocabulary(vocabItems.stream()
                    .map(VocabularyItem::getTerm)
                    .filter(t -> t != null && !t.isBlank())
                    .limit(30)
                    .toList());
        }
        if (request.getGrammar() == null || request.getGrammar().isEmpty()) {
            request.setGrammar(grammarItems.stream()
                    .map(GrammarItem::getPattern)
                    .filter(p -> p != null && !p.isBlank())
                    .limit(12)
                    .toList());
        }
        String userId = principal != null ? principal.getId() : null;
        Map<String, Object> dialogue = sampleDialogueService.getOrGenerateSampleDialogue(
                request, vocabItems, grammarItems, userId
        );
        return ResponseEntity.ok(ApiResponse.success("Đã sẵn sàng đoạn hội thoại mẫu", dialogue));
    }

    /**
     * Giải thích & dịch sâu 4 phần cho 1 câu hỏi JLPT (Hán tự/cách nhớ, 4 đáp án, ngữ pháp, bản dịch có phân tích).
     * Kết quả được lưu cache dùng chung trên Firestore exam_ai_explanations.
     */
    @PostMapping("/exam/explain")
    public ResponseEntity<ApiResponse<Map<String, Object>>> explainExamQuestion(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiExamExplainRequest request) {
        try {
            String userId = principal != null ? principal.getId() : null;
            Map<String, Object> detail = aiRuntimeService.explainExamQuestion(request, userId);
            return ResponseEntity.ok(ApiResponse.success("Đã tạo giải thích & phân tích chi tiết", detail));
        } catch (org.springframework.web.server.ResponseStatusException rse) {
            return ResponseEntity.status(rse.getStatusCode())
                    .body(ApiResponse.error(rse.getReason() != null ? rse.getReason() : "AI Sensei tạm thời bận"));
        }
    }

    /**
     * A.I. Challenge cho bài Từ vựng / Ngữ pháp: gửi nội dung bài học lên Gemini để tạo 8-20 câu trắc nghiệm
     * theo độ khó (EASY / MEDIUM / HARD) và tùy chọn cho phép từ vựng ngoài trình độ.
     */
    @PostMapping("/lesson-challenge")
    public ResponseEntity<ApiResponse<Map<String, Object>>> generateLessonChallenge(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiLessonChallengeRequest request) {
        try {
            String userId = principal != null ? principal.getId() : null;
            Map<String, Object> challenge = aiRuntimeService.generateLessonChallenge(request, userId);
            return ResponseEntity.ok(ApiResponse.success("Đã tạo bộ câu hỏi A.I. Challenge thành công", challenge));
        } catch (org.springframework.web.server.ResponseStatusException rse) {
            return ResponseEntity.status(rse.getStatusCode())
                    .body(ApiResponse.error(rse.getReason() != null ? rse.getReason() : "Không thể tạo A.I. Challenge lúc này"));
        }
    }

    /**
     * Stage 3 (P2): Học viên gửi khiếu nại AI chấm sai -> Tạo bản ghi PENDING thực tế vào ai_evaluation_audits để Admin phúc khảo.
     */
    @PostMapping("/appeals")
    public ResponseEntity<ApiResponse<AiAuditEntry>> submitAppeal(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiAppealCreateRequest request) {
        if (!isAiSenseiActive()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(ApiResponse.error("Tính năng khiếu nại AI Quest 4 hiện đang tạm tắt bởi Quản trị viên."));
        }

        String userId = principal != null ? principal.getId()
                : (request.getUserId() != null && !request.getUserId().isBlank() ? request.getUserId() : "anonymous");
        String username = principal != null ? principal.getUsername()
                : (request.getUsername() != null && !request.getUsername().isBlank() ? request.getUsername() : "hocvien");

        AiAuditEntry entry = new AiAuditEntry(
                null,
                userId,
                username,
                request.getMilestoneId() != null ? request.getMilestoneId() : "unknown_milestone",
                request.getPromptText() != null ? request.getPromptText() : "Thực hành viết câu Quest 4",
                request.getStudentInput().trim(),
                request.getAiFeedback() != null ? request.getAiFeedback() : "",
                request.getAiScore(),
                request.getStudentReason().trim()
        );
        if (request.getMilestoneTitle() != null && !request.getMilestoneTitle().isBlank()) {
            entry.setMilestoneTitle(request.getMilestoneTitle());
        }
        if (request.getQuestTitle() != null && !request.getQuestTitle().isBlank()) {
            entry.setQuestTitle(request.getQuestTitle());
        }
        if (request.getModelVersion() != null && !request.getModelVersion().isBlank()) {
            entry.setModelVersion(request.getModelVersion().trim());
        }

        AiAuditEntry saved = aiAuditRepository.save(entry);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Đã gửi khiếu nại lên ban quản trị KIZUNA để phúc khảo", saved));
    }
}
