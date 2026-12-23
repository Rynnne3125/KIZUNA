package com.kizuna;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.dto.request.LoginRequest;
import com.kizuna.repository.UserFirestoreRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
public class NotificationDeliveryIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private UserFirestoreRepository userFirestoreRepository;

    private String adminToken;
    private String studentToken;

    @BeforeEach
    void setUp() throws Exception {
        MvcResult adminRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("admin", "admin123"))))
                .andExpect(status().isOk())
                .andReturn();
        adminToken = objectMapper.readTree(adminRes.getResponse().getContentAsString())
                .path("data").path("token").asText();

        MvcResult studentRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("user", "user123"))))
                .andExpect(status().isOk())
                .andReturn();
        studentToken = objectMapper.readTree(studentRes.getResponse().getContentAsString())
                .path("data").path("token").asText();
    }

    @Test
    @DisplayName("Unauthenticated request to /api/v1/notifications is rejected with 401")
    void notificationsRequiresAuth() throws Exception {
        mockMvc.perform(get("/api/v1/notifications"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Admin broadcast and targeted notifications appear accurately in user inbox")
    void adminBroadcastAndTargetedNotificationsReachUserInbox() throws Exception {
        String broadcastTitle = "Broadcast_" + System.currentTimeMillis();
        Map<String, Object> broadcastPayload = Map.of(
                "title", broadcastTitle,
                "message", "Chào mừng học viên đến với KIZUNA",
                "url", "/roadmap",
                "deliveryType", "IMMEDIATE",
                "audienceType", "ALL"
        );

        mockMvc.perform(post("/api/v1/admin/notifications")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(broadcastPayload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.title", is(broadcastTitle)));

        // Targeted notification for another user only
        String otherOnlyTitle = "OtherOnly_" + System.currentTimeMillis();
        Map<String, Object> otherPayload = Map.of(
                "title", otherOnlyTitle,
                "message", "Chỉ dành cho user khác",
                "deliveryType", "IMMEDIATE",
                "audienceType", "SELECTED_USERS",
                "recipientUserIds", List.of("usr_someone_else_999")
        );

        mockMvc.perform(post("/api/v1/admin/notifications")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(otherPayload)))
                .andExpect(status().isCreated());

        // Student inbox contains broadcast, excludes other-only (both JWT /notifications and Firebase-compatible /notifications/feed)
        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data[*].title", hasItem(broadcastTitle)))
                .andExpect(jsonPath("$.data[*].title", not(hasItem(otherOnlyTitle))));

        mockMvc.perform(get("/api/v1/notifications/feed")
                        .param("userId", "firebase_uid_demo")
                        .param("email", "demo@kizuna.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].title", hasItem(broadcastTitle)))
                .andExpect(jsonPath("$.data[*].title", not(hasItem(otherOnlyTitle))));
    }

    @Test
    @DisplayName("User can read FCM public config and register/unregister an FCM device token")
    void fcmTokenRegistrationLifecycle() throws Exception {
        mockMvc.perform(get("/api/v1/notifications/public-config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.provider", is("fcm")))
                .andExpect(jsonPath("$.data.enabled", is(true)));

        String fakeToken = "fcm_test_token_" + System.currentTimeMillis() + "_abcdef123456";
        mockMvc.perform(post("/api/v1/notifications/fcm-token")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", fakeToken,
                                "platform", "WEB"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.platform", is("WEB")))
                .andExpect(jsonPath("$.data.registeredDevices", greaterThanOrEqualTo(1)));

        mockMvc.perform(delete("/api/v1/notifications/fcm-token")
                        .param("token", fakeToken)
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", is(true)));
    }
}
