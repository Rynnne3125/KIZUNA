package com.kizuna;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.dto.request.LoginRequest;
import com.kizuna.repository.UserFirestoreRepository;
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
class PracticeDataIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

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
    void enforcesAuthRbacAndSupportsFullCrudForPracticeSessionsAndSampleDialogues() throws Exception {
        String userJwt = loginAs("user", "user123");
        String adminJwt = loginAs("admin", "admin123");

        // 1. Unauthenticated blocked
        mockMvc.perform(get("/api/v1/user/practice-sessions/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/practice/overview")).andExpect(status().isUnauthorized());

        // 2. Regular USER forbidden from admin practice endpoints
        mockMvc.perform(get("/api/v1/admin/practice/overview")
                        .header("Authorization", "Bearer " + userJwt))
                .andExpect(status().isForbidden());

        // 3. Learner validation + ownership
        Map<String, Object> badPayload = Map.of("skill", "INVALID", "title", "Test", "scorePercent", 120);
        mockMvc.perform(post("/api/v1/user/practice-sessions")
                        .header("Authorization", "Bearer " + userJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badPayload)))
                .andExpect(status().isBadRequest());

        Map<String, Object> sessionPayload = Map.of(
                "skill", "LISTENING",
                "level", "N5",
                "refId", "unit_1",
                "title", "Bài 1: Luyện nghe",
                "scorePercent", 85,
                "totalItems", 20,
                "correctItems", 17,
                "weakItems", List.of("私", "学生"),
                "coachMode", "VOICEVOX"
        );
        String createdJson = mockMvc.perform(post("/api/v1/user/practice-sessions")
                        .header("Authorization", "Bearer " + userJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(sessionPayload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.username").value("user"))
                .andExpect(jsonPath("$.data.scorePercent").value(85))
                .andReturn().getResponse().getContentAsString();
        String sessionId = objectMapper.readTree(createdJson).path("data").path("id").asText();

        mockMvc.perform(get("/api/v1/user/practice-sessions/me")
                        .header("Authorization", "Bearer " + userJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(sessionId));

        // 4. Admin CRUD on practice sessions
        mockMvc.perform(get("/api/v1/admin/practice/sessions")
                        .param("skill", "LISTENING")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.id=='" + sessionId + "')]").exists());

        mockMvc.perform(put("/api/v1/admin/practice/sessions/" + sessionId)
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("notes", "Admin reviewed", "scorePercent", 90))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scorePercent").value(90))
                .andExpect(jsonPath("$.data.notes").value("Admin reviewed"));

        mockMvc.perform(delete("/api/v1/admin/practice/sessions/" + sessionId)
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk());

        // 5. Admin CRUD on sample dialogues + zero-quota reuse
        Map<String, Object> dlgPayload = Map.of(
                "milestoneId", "ms_test_b01",
                "scenarioTitle", "Tình huống test Admin",
                "scenarioSummaryVi", "Aoi và Haruto chào hỏi ngắn.",
                "lockedByAdmin", true,
                "lines", List.of(
                        Map.of("speaker", "female", "speakerName", "Aoi (葵)", "textJp", "こんにちは。", "readingJp", "こんにちは。", "meaningVi", "Xin chào.", "focusTag", "こんにちは"),
                        Map.of("speaker", "male", "speakerName", "Haruto (陽翔)", "textJp", "はい、こんにちは！", "readingJp", "はい、こんにちは！", "meaningVi", "Vâng, xin chào!", "focusTag", "こんにちは")
                )
        );
        String dlgCreated = mockMvc.perform(post("/api/v1/admin/practice/sample-dialogues")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dlgPayload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.coachMode").value("ADMIN_CURATED"))
                .andReturn().getResponse().getContentAsString();
        String dlgId = objectMapper.readTree(dlgCreated).path("data").path("id").asText();

        mockMvc.perform(put("/api/v1/admin/practice/sample-dialogues/" + dlgId)
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "milestoneId", "ms_test_b01",
                                "scenarioTitle", "Tình huống test Admin",
                                "scenarioSummaryVi", "Bản đã chỉnh sửa.",
                                "lockedByAdmin", true,
                                "lines", dlgPayload.get("lines")
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.scenarioSummaryVi").value("Bản đã chỉnh sửa."));

        mockMvc.perform(get("/api/v1/admin/practice/overview")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sampleDialogueCacheCount").isNumber())
                .andExpect(jsonPath("$.data.aiStatus").exists())
                .andExpect(jsonPath("$.data.ttsStatus").exists());

        mockMvc.perform(delete("/api/v1/admin/practice/sample-dialogues/" + dlgId)
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk());
    }
}
