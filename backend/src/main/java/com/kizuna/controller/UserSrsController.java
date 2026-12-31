package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.dto.request.SrsReviewRequest;
import com.kizuna.dto.request.SrsSaveRequest;
import com.kizuna.model.UserSrsItem;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.SpacedRepetitionService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Learner spaced-repetition endpoints for saving cards, fetching due/all cards, deleting saved cards, and recording recall reviews.
 */
@RestController
@RequestMapping("/api/v1/user/srs")
public class UserSrsController {

    private final SpacedRepetitionService spacedRepetitionService;

    public UserSrsController(SpacedRepetitionService spacedRepetitionService) {
        this.spacedRepetitionService = spacedRepetitionService;
    }

    // 1. Lấy danh sách thẻ SRS đến hạn ôn tập hôm nay (bao gồm thẻ mới lưu & thẻ chưa thuộc)
    @GetMapping("/today")
    public ResponseEntity<ApiResponse<List<UserSrsItem>>> getDueItemsToday(
            @AuthenticationPrincipal UserPrincipal principal) {
        List<UserSrsItem> items = spacedRepetitionService.getDueItemsToday(principal.getId());
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách thẻ cần ôn tập hôm nay thành công", items));
    }

    // 2. Gửi kết quả đánh giá thẻ (0-5 sao) theo thuật toán FSRS-5 hoặc SM-2
    @PostMapping("/{itemId}/review")
    public ResponseEntity<ApiResponse<UserSrsItem>> reviewItem(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String itemId,
            @Valid @RequestBody SrsReviewRequest request) {
        UserSrsItem updated = spacedRepetitionService.reviewItem(principal.getId(), itemId, request);
        return ResponseEntity.ok(ApiResponse.success("Đánh giá thẻ thành công (+5 Điểm Năng Động)", updated));
    }

    // 3. Lấy tất cả thẻ trong hàng đợi ôn tập của học viên
    @GetMapping("/all")
    public ResponseEntity<ApiResponse<List<UserSrsItem>>> getAllUserItems(
            @AuthenticationPrincipal UserPrincipal principal) {
        List<UserSrsItem> items = spacedRepetitionService.getAllUserItems(principal.getId());
        return ResponseEntity.ok(ApiResponse.success("Lấy toàn bộ thẻ ôn tập thành công", items));
    }

    // 4. Lưu thẻ từ vựng / ngữ pháp / Kanji (hoặc đánh dấu chưa thuộc) vào mục ôn tập trên Trang chủ
    @PostMapping("/save")
    public ResponseEntity<ApiResponse<UserSrsItem>> saveCard(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody SrsSaveRequest request) {
        UserSrsItem saved = spacedRepetitionService.saveCard(principal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Đã lưu thẻ vào danh sách ôn tập", saved));
    }

    // 5. Xóa thẻ khỏi danh sách lưu ôn tập cá nhân
    @DeleteMapping("/{itemId}")
    public ResponseEntity<ApiResponse<String>> removeCard(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String itemId) {
        spacedRepetitionService.removeCard(principal.getId(), itemId);
        return ResponseEntity.ok(ApiResponse.success("Đã xóa thẻ khỏi danh sách ôn tập", itemId));
    }
}
