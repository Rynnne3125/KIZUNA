package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.model.UserNotificationItem;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.OneSignalNotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/notifications")
public class UserNotificationController {

    private final OneSignalNotificationService notificationService;

    public UserNotificationController(OneSignalNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping("/public-config")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getPublicConfig() {
        return ResponseEntity.ok(ApiResponse.success(
                "Lấy cấu hình thông báo đẩy FCM thành công",
                notificationService.getFcmPublicConfig()
        ));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<UserNotificationItem>>> listMyNotifications(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(name = "limit", defaultValue = "30") int limit) {
        String userId = principal != null ? principal.getId() : null;
        String username = principal != null ? principal.getUsername() : null;
        List<UserNotificationItem> items = notificationService.listNotificationsForUser(userId, username, null, limit);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách thông báo thành công", items));
    }

    @GetMapping("/feed")
    public ResponseEntity<ApiResponse<List<UserNotificationItem>>> listNotificationFeed(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(name = "userId", required = false) String userId,
            @RequestParam(name = "username", required = false) String username,
            @RequestParam(name = "email", required = false) String email,
            @RequestParam(name = "limit", defaultValue = "30") int limit) {
        String resolvedId = principal != null ? principal.getId() : userId;
        String resolvedUsername = principal != null ? principal.getUsername() : username;
        List<UserNotificationItem> items = notificationService.listNotificationsForUser(resolvedId, resolvedUsername, email, limit);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách thông báo thành công", items));
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<ApiResponse<Map<String, Object>>> markAsRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable("id") String id) {
        if (principal == null || principal.getId() == null || principal.getId().isBlank()) {
            return ResponseEntity.status(401).body(ApiResponse.error("Vui lòng đăng nhập để lưu trạng thái đã đọc."));
        }
        var updated = notificationService.markNotificationsRead(principal.getId(), List.of(id));
        return ResponseEntity.ok(ApiResponse.success("Đã lưu trạng thái đã đọc", Map.of(
                "notificationId", id,
                "readCount", updated.size()
        )));
    }

    @PostMapping("/read-all")
    public ResponseEntity<ApiResponse<Map<String, Object>>> markAllAsRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody(required = false) Map<String, List<String>> body) {
        if (principal == null || principal.getId() == null || principal.getId().isBlank()) {
            return ResponseEntity.status(401).body(ApiResponse.error("Vui lòng đăng nhập để lưu trạng thái đã đọc."));
        }
        List<String> ids = (body != null && body.get("ids") != null && !body.get("ids").isEmpty())
                ? body.get("ids")
                : notificationService.listNotificationsForUser(principal.getId(), principal.getUsername(), null, 100)
                        .stream()
                        .map(UserNotificationItem::getId)
                        .toList();
        var updated = notificationService.markNotificationsRead(principal.getId(), ids);
        return ResponseEntity.ok(ApiResponse.success("Đã đánh dấu tất cả thông báo là đã đọc", Map.of(
                "markedCount", ids.size(),
                "readCount", updated.size()
        )));
    }

    @PostMapping("/fcm-token")
    public ResponseEntity<ApiResponse<Map<String, Object>>> registerFcmToken(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, String> body) {
        try {
            String token = body != null ? body.get("token") : null;
            String platform = body != null ? body.getOrDefault("platform", "WEB") : "WEB";
            String userId = principal != null ? principal.getId() : (body != null ? body.get("userId") : "");
            String username = principal != null ? principal.getUsername() : (body != null ? body.get("username") : "");
            var saved = notificationService.registerFcmToken(userId, username, token, platform);
            return ResponseEntity.ok(ApiResponse.success("Đăng ký thiết bị nhận thông báo FCM thành công", Map.of(
                    "id", saved.getId(),
                    "platform", saved.getPlatform(),
                    "registeredDevices", notificationService.getRegisteredDeviceCount()
            )));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(ApiResponse.error(e.getMessage()));
        }
    }

    @DeleteMapping("/fcm-token")
    public ResponseEntity<ApiResponse<Boolean>> unregisterFcmToken(@RequestParam("token") String token) {
        boolean removed = notificationService.unregisterFcmToken(token);
        return ResponseEntity.ok(ApiResponse.success("Đã hủy đăng ký thiết bị FCM", removed));
    }
}
