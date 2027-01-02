package com.kizuna;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.dto.request.LoginRequest;
import com.kizuna.model.NotificationCampaign;
import com.kizuna.repository.UserFirestoreRepository;
import com.kizuna.service.OneSignalNotificationService;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class NotificationReadStateIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private OneSignalNotificationService notificationService;

    @MockitoBean
    private UserFirestoreRepository userFirestoreRepository;

    private String loginAs(String username, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(username, password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("token").asText();
    }

    @Test
    void persistsReadAndReadAllPerUserWithoutLeakingAcrossUsers() throws Exception {
        String userJwt = loginAs("user", "user123");
        String adminJwt = loginAs("admin", "admin123");

        NotificationCampaign req = new NotificationCampaign();
        req.setTitle("Test Read Persistence");
        req.setMessage("Kiểm tra lưu trạng thái đã đọc.");
        req.setDeliveryType("IMMEDIATE");
        req.setAudienceType("ALL");
        NotificationCampaign created = notificationService.createAndDispatch(req, "admin");

        try {
            // Unauthenticated blocked
            mockMvc.perform(post("/api/v1/notifications/read-all"))
                    .andExpect(status().isUnauthorized());

            // Initially unread for user
            String listBefore = mockMvc.perform(get("/api/v1/notifications")
                            .header("Authorization", "Bearer " + userJwt))
                    .andExpect(status().isOk())
                    .andReturn().getResponse().getContentAsString();
            var firstItem = objectMapper.readTree(listBefore).path("data").get(0);
            String notifId = firstItem.path("id").asText();

            // Mark one as read for user
            mockMvc.perform(post("/api/v1/notifications/" + notifId + "/read")
                            .header("Authorization", "Bearer " + userJwt))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.notificationId").value(notifId));

            // User sees read=true
            mockMvc.perform(get("/api/v1/notifications")
                            .header("Authorization", "Bearer " + userJwt))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data[?(@.id=='" + notifId + "')].read").value(org.hamcrest.Matchers.contains(true)));

            // Admin still sees read=false (isolated per user)
            mockMvc.perform(get("/api/v1/notifications")
                            .header("Authorization", "Bearer " + adminJwt))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data[?(@.id=='" + notifId + "')].read").value(org.hamcrest.Matchers.contains(false)));

            // Admin marks all read
            mockMvc.perform(post("/api/v1/notifications/read-all")
                            .header("Authorization", "Bearer " + adminJwt)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("ids", List.of(notifId)))))
                    .andExpect(status().isOk());

            mockMvc.perform(get("/api/v1/notifications")
                            .header("Authorization", "Bearer " + adminJwt))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data[?(@.id=='" + notifId + "')].read").value(org.hamcrest.Matchers.contains(true)));
        } finally {
            notificationService.deleteCampaign(created.getId());
        }
    }
}
