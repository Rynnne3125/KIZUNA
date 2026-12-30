package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.model.CommunityArenaModels.CommunityQuizSet;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.CommunityArenaService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Admin endpoints for authoring whitelist-controlled community review sets ("Bài tập lớn").
 * Protected under /api/v1/admin/** (ROLE_ADMIN only).
 */
@RestController
@RequestMapping("/api/v1/admin/arena")
public class AdminArenaController {

    private final CommunityArenaService arenaService;

    public AdminArenaController(CommunityArenaService arenaService) {
        this.arenaService = arenaService;
    }

    @GetMapping("/sets")
    public ResponseEntity<ApiResponse<List<CommunityQuizSet>>> listAllSets() {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách bài tập lớn thành công", arenaService.listAllSets()));
    }

    @GetMapping("/whitelist-options")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getWhitelistOptions(
            @RequestParam(required = false) String milestoneIds,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String q) {
        return ResponseEntity.ok(ApiResponse.success(
                "Tải kho Whitelist thành công",
                arenaService.queryWhitelistOptions(milestoneIds, level, q)));
    }

    @PostMapping("/sets")
    public ResponseEntity<ApiResponse<CommunityQuizSet>> createSet(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CommunityQuizSet request) {
        String adminUser = principal != null ? principal.getUsername() : "admin";
        CommunityQuizSet created = arenaService.createOrUpdateSet(null, request, adminUser);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Đã tạo bài tập lớn cộng đồng thành công", created));
    }

    @PutMapping("/sets/{id}")
    public ResponseEntity<ApiResponse<CommunityQuizSet>> updateSet(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id,
            @Valid @RequestBody CommunityQuizSet request) {
        String adminUser = principal != null ? principal.getUsername() : "admin";
        CommunityQuizSet updated = arenaService.createOrUpdateSet(id, request, adminUser);
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật bài tập lớn thành công", updated));
    }

    @DeleteMapping("/sets/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteSet(@PathVariable String id) {
        arenaService.deleteSet(id);
        return ResponseEntity.ok(ApiResponse.success("Đã xóa bài tập lớn", null));
    }
}
