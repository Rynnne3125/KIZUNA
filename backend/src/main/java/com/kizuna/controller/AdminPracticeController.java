package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.dto.request.PracticeSessionUpdateRequest;
import com.kizuna.dto.request.SampleDialogueUpsertRequest;
import com.kizuna.model.PracticeSessionEntry;
import com.kizuna.model.SampleDialogueCacheEntry;
import com.kizuna.repository.PracticeSessionRepository;
import com.kizuna.repository.SampleDialogueCacheRepository;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.AiRuntimeService;
import com.kizuna.service.CuratedSampleDialogues;
import com.kizuna.service.SampleDialogueService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Admin CRUD controller for managing persistent Quest 4 sample dialogues (`sample_dialogue_cache`),
 * learner practice sessions (`user_practice_sessions`), and live VOICEVOX / AI usage overview.
 */
@RestController
@RequestMapping("/api/v1/admin/practice")
public class AdminPracticeController {

    private final SampleDialogueCacheRepository dialogueCacheRepository;
    private final SampleDialogueService sampleDialogueService;
    private final PracticeSessionRepository practiceSessionRepository;
    private final TtsProxyController ttsProxyController;
    private final AiRuntimeService aiRuntimeService;

    public AdminPracticeController(
            SampleDialogueCacheRepository dialogueCacheRepository,
            SampleDialogueService sampleDialogueService,
            PracticeSessionRepository practiceSessionRepository,
            TtsProxyController ttsProxyController,
            AiRuntimeService aiRuntimeService) {
        this.dialogueCacheRepository = dialogueCacheRepository;
        this.sampleDialogueService = sampleDialogueService;
        this.practiceSessionRepository = practiceSessionRepository;
        this.ttsProxyController = ttsProxyController;
        this.aiRuntimeService = aiRuntimeService;
    }

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getOverview() {
        Map<String, Object> out = new LinkedHashMap<>(practiceSessionRepository.buildOverview());
        out.put("sampleDialogueCacheCount", dialogueCacheRepository.count());

        var ttsEnv = ttsProxyController.getTtsStatus().getBody();
        out.put("ttsStatus", ttsEnv != null ? ttsEnv.getData() : Map.of());

        Map<String, Object> aiStatus = new LinkedHashMap<>();
        aiStatus.put("geminiConfigured", aiRuntimeService.hasApiKey());
        aiStatus.put("geminiModel", aiRuntimeService.getConfig().getModel());
        aiStatus.put("localLlmEnabled", aiRuntimeService.isLocalLlmEnabled());
        aiStatus.put("localLlmModel", aiRuntimeService.getLocalLlmModel());
        out.put("aiStatus", aiStatus);

        return ResponseEntity.ok(ApiResponse.success("Lấy tổng quan luyện tập & hội thoại thành công", out));
    }

    // ---- Sample Dialogues CRUD ----

    @GetMapping("/sample-dialogues")
    public ResponseEntity<ApiResponse<List<SampleDialogueCacheEntry>>> listSampleDialogues(
            @RequestParam(required = false) String milestoneId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false, defaultValue = "false") boolean exactMilestone,
            @RequestParam(required = false, defaultValue = "false") boolean includeCurated) {
        List<SampleDialogueCacheEntry> saved = dialogueCacheRepository.findAll(milestoneId, search, exactMilestone);
        if (!includeCurated || milestoneId == null || milestoneId.isBlank()) {
            return ResponseEntity.ok(ApiResponse.success("Lấy danh sách hội thoại mẫu thành công", saved));
        }

        List<SampleDialogueCacheEntry> combined = new java.util.ArrayList<>(saved);
        java.util.Set<String> savedTitles = new java.util.HashSet<>();
        for (SampleDialogueCacheEntry s : saved) {
            if (s.getScenarioTitle() != null) savedTitles.add(s.getScenarioTitle().trim().toLowerCase(java.util.Locale.ROOT));
        }
        int idx = 1;
        for (Map<String, Object> tpl : CuratedSampleDialogues.buildPreviewTemplates(milestoneId.trim())) {
            String title = String.valueOf(tpl.getOrDefault("scenarioTitle", "Tình huống " + idx));
            if (savedTitles.contains(title.trim().toLowerCase(java.util.Locale.ROOT))) {
                idx++;
                continue;
            }
            SampleDialogueCacheEntry entry = new SampleDialogueCacheEntry();
            entry.setId("curated__" + milestoneId.trim().replaceAll("[^a-zA-Z0-9_-]", "_") + "__" + (idx++));
            entry.setMilestoneId(milestoneId.trim());
            entry.setScenarioTitle(title);
            entry.setScenarioSummaryVi(String.valueOf(tpl.getOrDefault("scenarioSummaryVi", "")));
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> lines = (List<Map<String, Object>>) tpl.getOrDefault("lines", List.of());
            entry.setLines(lines);
            entry.setCoachMode("CURATED_TEMPLATE");
            entry.setLockedByAdmin(false);
            entry.setUpdatedBy("curated-seed");
            entry.setUpdatedAt("");
            entry.setUpdatedAtMs(0L);
            combined.add(entry);
        }
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách hội thoại mẫu thành công", combined));
    }

    @PostMapping("/sample-dialogues")
    public ResponseEntity<ApiResponse<SampleDialogueCacheEntry>> createSampleDialogue(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody SampleDialogueUpsertRequest req) {
        SampleDialogueCacheEntry entry = new SampleDialogueCacheEntry();
        entry.setId(SampleDialogueCacheRepository.buildId(req.getMilestoneId(), req.getScenarioTitle()));
        entry.setMilestoneId(req.getMilestoneId().trim());
        entry.setScenarioTitle(req.getScenarioTitle().trim());
        entry.setScenarioSummaryVi(req.getScenarioSummaryVi().trim());
        entry.setLines(req.getLines());
        entry.setCoachMode("ADMIN_CURATED");
        entry.setLockedByAdmin(req.getLockedByAdmin() == null || req.getLockedByAdmin());
        entry.setUpdatedBy(principal != null ? principal.getUsername() : "admin");

        SampleDialogueCacheEntry saved = dialogueCacheRepository.save(entry);
        sampleDialogueService.putCacheEntry(saved);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Đã tạo hội thoại mẫu và lưu cache Firestore", saved));
    }

    @PutMapping("/sample-dialogues/{id}")
    public ResponseEntity<ApiResponse<SampleDialogueCacheEntry>> updateSampleDialogue(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id,
            @Valid @RequestBody SampleDialogueUpsertRequest req) {
        SampleDialogueCacheEntry existing = dialogueCacheRepository.findById(id).orElse(null);
        if (existing == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.error("Không tìm thấy hội thoại mẫu"));
        }
        existing.setMilestoneId(req.getMilestoneId().trim());
        existing.setScenarioTitle(req.getScenarioTitle().trim());
        existing.setScenarioSummaryVi(req.getScenarioSummaryVi().trim());
        existing.setLines(req.getLines());
        existing.setCoachMode("ADMIN_CURATED");
        existing.setLockedByAdmin(req.getLockedByAdmin() == null || req.getLockedByAdmin());
        existing.setUpdatedBy(principal != null ? principal.getUsername() : "admin");

        SampleDialogueCacheEntry saved = dialogueCacheRepository.save(existing);
        sampleDialogueService.putCacheEntry(saved);
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật hội thoại mẫu", saved));
    }

    @DeleteMapping("/sample-dialogues/{id}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> deleteSampleDialogue(@PathVariable String id) {
        boolean deleted = dialogueCacheRepository.deleteById(id);
        sampleDialogueService.evictCacheEntry(id);
        if (!deleted) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.error("Không tìm thấy hội thoại mẫu để xóa"));
        }
        return ResponseEntity.ok(ApiResponse.success("Đã xóa cache hội thoại mẫu", Map.of("id", id, "deleted", true)));
    }

    // ---- Practice Sessions CRUD ----

    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<List<PracticeSessionEntry>>> listSessions(
            @RequestParam(required = false) String skill,
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "100") int limit) {
        return ResponseEntity.ok(ApiResponse.success(
                "Lấy lịch sử luyện tập thành công",
                practiceSessionRepository.findAll(skill, userId, search, limit)
        ));
    }

    @PutMapping("/sessions/{id}")
    public ResponseEntity<ApiResponse<PracticeSessionEntry>> updateSession(
            @PathVariable String id,
            @Valid @RequestBody PracticeSessionUpdateRequest req) {
        PracticeSessionEntry existing = practiceSessionRepository.findById(id).orElse(null);
        if (existing == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.error("Không tìm thấy buổi luyện tập"));
        }
        if (req.getTitle() != null && !req.getTitle().isBlank()) existing.setTitle(req.getTitle().trim());
        if (req.getScorePercent() != null) existing.setScorePercent(req.getScorePercent());
        if (req.getNotes() != null) existing.setNotes(req.getNotes().trim());
        if (req.getWeakItems() != null) existing.setWeakItems(req.getWeakItems());
        PracticeSessionEntry saved = practiceSessionRepository.save(existing);
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật buổi luyện tập", saved));
    }

    @DeleteMapping("/sessions/{id}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> deleteSession(@PathVariable String id) {
        boolean deleted = practiceSessionRepository.deleteById(id);
        if (!deleted) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.error("Không tìm thấy buổi luyện tập để xóa"));
        }
        return ResponseEntity.ok(ApiResponse.success("Đã xóa buổi luyện tập", Map.of("id", id, "deleted", true)));
    }
}
