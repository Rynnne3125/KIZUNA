package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.model.UserSrsItem;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.ImmersionService;
import com.kizuna.service.KnowledgeGraphService;
import com.kizuna.service.PracticeLabContentService;
import com.kizuna.service.ProtegeSessionService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Phase 5 Innovation Lab endpoints (#23 Knowledge Graph, #24 Protégé Effect, #26 Immersion i+1).
 */
@RestController
@RequestMapping("/api/v1")
public class InnovationLabController {

    public record ProtegeAuditRequest(
            @NotBlank String challengeId,
            String selectedErrorType,
            @NotBlank @Size(max = 400) String correctedSentenceJp,
            @Size(max = 600) String explanationVi
    ) {}

    public record ImmersionAnalyzeRequest(
            @NotBlank(message = "Vui lòng nhập hoặc trích xuất đoạn chữ tiếng Nhật") @Size(max = 800) String text,
            String learnerLevel
    ) {}

    public record ImmersionSaveRequest(String vocabId, @NotBlank String surface) {}

    private final KnowledgeGraphService knowledgeGraphService;
    private final ProtegeSessionService protegeSessionService;
    private final ImmersionService immersionService;
    private final PracticeLabContentService labContentService;

    public InnovationLabController(
            KnowledgeGraphService knowledgeGraphService,
            ProtegeSessionService protegeSessionService,
            ImmersionService immersionService,
            PracticeLabContentService labContentService) {
        this.knowledgeGraphService = knowledgeGraphService;
        this.protegeSessionService = protegeSessionService;
        this.immersionService = immersionService;
        this.labContentService = labContentService;
    }

    @GetMapping("/lab/content")
    public ResponseEntity<ApiResponse<java.util.List<Map<String, Object>>>> listPublicLabContent(
            @RequestParam(required = false) String kind) {
        return ResponseEntity.ok(ApiResponse.success("Đã tải dữ liệu góc luyện tập", labContentService.listByKind(kind)));
    }

    @GetMapping("/knowledge-graph/priority")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getKnowledgeGraphPriority(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "8") int limit) {
        String userId = principal != null ? principal.getId() : null;
        return ResponseEntity.ok(ApiResponse.success(
                "Đã tính điểm ưu tiên ôn tập theo đồ thị tri thức & FSRS-5",
                knowledgeGraphService.getHighYieldPriority(userId, limit)));
    }

    @PostMapping("/ai/protege/challenge")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getProtegeChallenge(
            @RequestBody(required = false) Map<String, String> body) {
        String filter = body != null ? body.get("errorType") : null;
        String exclude = body != null ? body.get("excludeId") : null;
        return ResponseEntity.ok(ApiResponse.success(
                "Đã tạo câu viết cố tình sai của AI Bạn học",
                protegeSessionService.getChallenge(filter, exclude)));
    }

    @PostMapping("/ai/protege/audit")
    public ResponseEntity<ApiResponse<Map<String, Object>>> auditProtegeCorrection(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ProtegeAuditRequest req) {
        String userId = principal != null ? principal.getId() : null;
        String username = principal != null ? principal.getUsername() : "learner";
        return ResponseEntity.ok(ApiResponse.success(
                "AI Auditor đã hoàn tất đánh giá bài sửa lỗi",
                protegeSessionService.auditCorrection(
                        req.challengeId(), req.selectedErrorType(), req.correctedSentenceJp(), req.explanationVi(),
                        userId, username, "LEARNER")));
    }

    @PostMapping("/immersion/analyze")
    public ResponseEntity<ApiResponse<Map<String, Object>>> analyzeImmersionText(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ImmersionAnalyzeRequest req) {
        String userId = principal != null ? principal.getId() : null;
        return ResponseEntity.ok(ApiResponse.success(
                "Đã phân tích văn bản i+1 bằng Kuromoji & SRS",
                immersionService.analyzeText(req.text(), userId, req.learnerLevel())));
    }

    @PostMapping("/immersion/save-word")
    public ResponseEntity<ApiResponse<UserSrsItem>> saveImmersionWord(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ImmersionSaveRequest req) {
        UserSrsItem saved = immersionService.saveWordToSrs(principal.getId(), req.vocabId(), req.surface());
        return ResponseEntity.ok(ApiResponse.success("Đã lưu từ i+1 vào hàng đợi FSRS-5", saved));
    }
}
