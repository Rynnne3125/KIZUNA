package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.PracticeLabContentService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Admin CRUD endpoints for managing "Góc Luyện Tập Thông Minh" datasets
 * (Hán–Việt easily confused words and real-world Japanese reading samples).
 * Protected under /api/v1/admin/** (ROLE_ADMIN only).
 */
@RestController
@RequestMapping("/api/v1/admin/lab")
public class AdminLabController {

    private final PracticeLabContentService labContentService;

    public AdminLabController(PracticeLabContentService labContentService) {
        this.labContentService = labContentService;
    }

    @GetMapping("/content")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> list(@RequestParam(required = false) String kind) {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách nội dung luyện tập thành công", labContentService.listByKind(kind)));
    }

    @PostMapping("/content")
    public ResponseEntity<ApiResponse<Map<String, Object>>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        String admin = principal != null ? principal.getUsername() : "admin";
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Đã thêm nội dung luyện tập mới", labContentService.saveItem(null, body, admin)));
    }

    @PutMapping("/content/{id}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id,
            @RequestBody Map<String, Object> body) {
        String admin = principal != null ? principal.getUsername() : "admin";
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật nội dung luyện tập", labContentService.saveItem(id, body, admin)));
    }

    @DeleteMapping("/content/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable String id) {
        labContentService.deleteItem(id);
        return ResponseEntity.ok(ApiResponse.success("Đã xóa mục nội dung", null));
    }
}
