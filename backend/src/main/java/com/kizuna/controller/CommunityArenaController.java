package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.CommunityArenaService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Learner endpoints for "Phòng Ôn Tập Cộng Đồng" (group review rooms under the Exam section).
 * First entrant acts as host and starts the session once everyone is ready.
 */
@RestController
@RequestMapping("/api/v1/arena")
public class CommunityArenaController {

    public record CreateRoomRequest(
            @NotBlank(message = "quizSetId không được để trống") String quizSetId,
            Boolean autoStartSolo
    ) {}
    public record JoinRoomRequest(@NotBlank(message = "Mã phòng không được để trống") String roomCode) {}
    public record ReadyRequest(Boolean ready) {}
    public record SubmitAnswerRequest(
            @NotBlank(message = "questionId không được để trống") String questionId,
            String selectedOptionId,
            @Min(0) long responseTimeMs
    ) {}

    private final CommunityArenaService arenaService;

    public CommunityArenaController(CommunityArenaService arenaService) {
        this.arenaService = arenaService;
    }

    @GetMapping("/sets")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listPublishedSets() {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách bài tập cộng đồng thành công", arenaService.listPublishedSetsWithRoomCounts()));
    }

    @GetMapping("/rooms")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listOpenRooms(
            @AuthenticationPrincipal UserPrincipal principal) {
        String viewerId = principal != null ? principal.getId() : null;
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách phòng đang mở thành công", arenaService.listOpenRooms(viewerId)));
    }

    @PostMapping("/rooms")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createRoom(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateRoomRequest request) {
        boolean solo = Boolean.TRUE.equals(request.autoStartSolo());
        Map<String, Object> room = arenaService.createRoom(request.quizSetId(), principal, solo);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(
                        solo ? "Đã bắt đầu phiên luyện nhanh" : "Đã mở phòng ôn tập (bạn là chủ phòng)",
                        room));
    }

    @PostMapping("/rooms/{roomId}/finish")
    public ResponseEntity<ApiResponse<Map<String, Object>>> finishRoom(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String roomId) {
        return ResponseEntity.ok(ApiResponse.success(
                "Đã kết thúc phiên ôn tập", arenaService.finishRoom(roomId, principal)));
    }

    @DeleteMapping("/rooms/{roomId}")
    public ResponseEntity<ApiResponse<Void>> closeRoom(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String roomId) {
        arenaService.closeRoom(roomId, principal);
        return ResponseEntity.ok(ApiResponse.success("Đã đóng phòng ôn tập", null));
    }

    @PostMapping("/rooms/join")
    public ResponseEntity<ApiResponse<Map<String, Object>>> joinRoom(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody JoinRoomRequest request) {
        Map<String, Object> room = arenaService.joinRoom(request.roomCode(), principal);
        return ResponseEntity.ok(ApiResponse.success("Đã vào phòng ôn tập", room));
    }

    @GetMapping("/rooms/{roomId}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getRoom(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String roomId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy trạng thái phòng thành công", arenaService.getRoomSnapshot(roomId, principal.getId())));
    }

    @PostMapping("/rooms/{roomId}/ready")
    public ResponseEntity<ApiResponse<Map<String, Object>>> toggleReady(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String roomId,
            @RequestBody(required = false) ReadyRequest request) {
        Boolean explicit = request != null ? request.ready() : null;
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật trạng thái sẵn sàng", arenaService.toggleReady(roomId, principal, explicit)));
    }

    @PostMapping("/rooms/{roomId}/start")
    public ResponseEntity<ApiResponse<Map<String, Object>>> startRoom(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String roomId) {
        return ResponseEntity.ok(ApiResponse.success("Bắt đầu phiên ôn tập cộng đồng", arenaService.startRoom(roomId, principal)));
    }

    @PostMapping("/rooms/{roomId}/answer")
    public ResponseEntity<ApiResponse<Map<String, Object>>> submitAnswer(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String roomId,
            @Valid @RequestBody SubmitAnswerRequest request) {
        Map<String, Object> res = arenaService.submitAnswer(
                roomId, principal, request.questionId(), request.selectedOptionId(), request.responseTimeMs());
        return ResponseEntity.ok(ApiResponse.success("Đã ghi nhận đáp án", res));
    }

    @PostMapping("/rooms/{roomId}/save-weak-to-srs")
    public ResponseEntity<ApiResponse<Map<String, Object>>> saveWeakToSrs(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String roomId) {
        int count = arenaService.saveMissedItemsToSrs(roomId, principal);
        return ResponseEntity.ok(ApiResponse.success(
                "Đã thêm " + count + " mục làm sai vào hàng đợi ôn tập FSRS-5",
                Map.of("savedCount", count)));
    }
}
