package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.model.NotificationCampaign;
import com.kizuna.repository.AdminActivityLogRepository;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.OneSignalNotificationService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/notifications")
public class AdminNotificationController {

    private final OneSignalNotificationService notificationService;
    private final AdminActivityLogRepository activityLogRepository;

    public AdminNotificationController(OneSignalNotificationService notificationService,
                                       AdminActivityLogRepository activityLogRepository) {
        this.notificationService = notificationService;
        this.activityLogRepository = activityLogRepository;
    }

    private String actor(UserPrincipal principal) {
        return principal != null ? principal.getUsername() : "admin";
    }

    @GetMapping
    public ResponseEntity<ApiResponse<Map<String, Object>>> listNotifications() {
        List<NotificationCampaign> campaigns = notificationService.listCampaigns();
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách thông báo thành công", Map.of(
                "config", notificationService.getConfigStatus(),
                "campaigns", campaigns
        )));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<NotificationCampaign>> createNotification(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody NotificationCampaign request) {
        try {
            NotificationCampaign created = notificationService.createAndDispatch(request, actor(principal));
            activityLogRepository.record(
                    actor(principal),
                    "NOTIFICATION_" + created.getDeliveryType(),
                    "NOTIFICATION",
                    created.getId(),
                    "Gửi thông báo FCM (" + created.getDeliveryType() + "/" + created.getAudienceType() + "): " + created.getTitle()
            );
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(ApiResponse.success("Tạo & xử lý thông báo thành công", created));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(ApiResponse.error(e.getMessage()));
        }
    }

    @PutMapping("/config")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateOneSignalConfig(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, String> body) {
        Map<String, Object> updated = notificationService.updateRuntimeConfig(
                body.get("appId"),
                body.get("restApiKey")
        );
        activityLogRepository.record(
                actor(principal),
                "ONESIGNAL_CONFIG_UPDATE",
                "SYSTEM",
                "onesignal",
                "Cập nhật cấu hình kết nối OneSignal"
        );
        return ResponseEntity.ok(ApiResponse.success("Cập nhật cấu hình OneSignal thành công", updated));
    }

    @PatchMapping("/{id}/toggle")
    public ResponseEntity<ApiResponse<NotificationCampaign>> toggleCampaign(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id,
            @RequestBody Map<String, Boolean> body) {
        try {
            boolean active = Boolean.TRUE.equals(body.get("active"));
            NotificationCampaign updated = notificationService.toggleDailyCampaign(id, active);
            activityLogRepository.record(
                    actor(principal),
                    "NOTIFICATION_TOGGLE",
                    "NOTIFICATION",
                    id,
                    (active ? "Bật" : "Tạm dừng") + " lịch thông báo hằng ngày: " + updated.getTitle()
            );
            return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái chiến dịch thành công", updated));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.error(e.getMessage()));
        }
    }

    @PostMapping("/{id}/trigger")
    public ResponseEntity<ApiResponse<NotificationCampaign>> triggerCampaignNow(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id) {
        try {
            NotificationCampaign updated = notificationService.triggerNow(id);
            activityLogRepository.record(
                    actor(principal),
                    "NOTIFICATION_TRIGGER",
                    "NOTIFICATION",
                    id,
                    "Chạy gửi ngay chiến dịch thông báo: " + updated.getTitle()
            );
            return ResponseEntity.ok(ApiResponse.success("Đã gửi thông báo thành công", updated));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.error(e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<String>> deleteCampaign(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id) {
        boolean deleted = notificationService.deleteCampaign(id);
        if (!deleted) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.error("Không tìm thấy chiến dịch thông báo."));
        }
        activityLogRepository.record(actor(principal), "NOTIFICATION_DELETE", "NOTIFICATION", id, "Hủy/Xóa chiến dịch thông báo");
        return ResponseEntity.ok(ApiResponse.success("Đã hủy & xóa chiến dịch thông báo", id));
    }
}
