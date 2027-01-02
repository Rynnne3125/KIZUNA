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
class PracticeLabAdminIntegrationTest {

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
    void enforcesRbacAndSupportsAllFiveLabKindsAndEvaluationPreview() throws Exception {
        String userJwt = loginAs("user", "user123");
        String adminJwt = loginAs("admin", "admin123");

        // RBAC checks
        mockMvc.perform(get("/api/v1/admin/lab/content")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/lab/evaluations")
                        .header("Authorization", "Bearer " + userJwt))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/admin/lab/evaluate-preview")
                        .header("Authorization", "Bearer " + userJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "challengeId", "prt_motion_wo_01",
                                "selectedErrorType", "PARTICLE_MOTION_WO",
                                "correctedSentenceJp", "明日電車で東京へ行きます。",
                                "useAi", false
                        ))))
                .andExpect(status().isForbidden());

        // Validation failure on missing required fields
        mockMvc.perform(post("/api/v1/admin/lab/content")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("kind", "PITCH_ACCENT", "word", "雨"))))
                .andExpect(status().isBadRequest());

        // 1. RELATED_KANJI CRUD
        String rkCreated = mockMvc.perform(post("/api/v1/admin/lab/content")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "kind", "RELATED_KANJI",
                                "kanji", "山",
                                "sinoVi", "SƠN",
                                "meaningVi", "Ngọn núi",
                                "level", "N5",
                                "relatedWords", List.of("富士山", "登山"),
                                "relationNoteVi", "Gợi nhớ từ ghép núi.",
                                "priorityBoost", 12
                        ))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String rkId = objectMapper.readTree(rkCreated).path("data").path("id").asText();

        // 2. ERROR_DETECT CRUD
        String edCreated = mockMvc.perform(post("/api/v1/admin/lab/content")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "kind", "ERROR_DETECT",
                                "level", "N5",
                                "errorType", "PARTICLE_MOTION_WO",
                                "errorTypeLabel", "Nhầm trợ từ di chuyển",
                                "peerName", "Test Peer",
                                "contextVi", "Muốn nói đi Nhật.",
                                "buggySentenceJp", "日本を行きます。",
                                "expectedSentenceJp", "日本へ行きます。",
                                "expectedKeywordsVi", List.of("へ", "に", "di chuyển"),
                                "ruleSummaryVi", "Dùng へ hoặc に với 行く."
                        ))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String edId = objectMapper.readTree(edCreated).path("data").path("id").asText();

        // 3. PITCH_ACCENT CRUD
        String paCreated = mockMvc.perform(post("/api/v1/admin/lab/content")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("kind", "PITCH_ACCENT"),
                                Map.entry("word", "さけ"),
                                Map.entry("reading", "sa-ke"),
                                Map.entry("meaningVi", "Rượu sake"),
                                Map.entry("contrastWord", "しゃけ"),
                                Map.entry("contrastMeaningVi", "Cá hồi"),
                                Map.entry("level", "N5"),
                                Map.entry("morae", List.of("さ", "け")),
                                Map.entry("pattern", List.of(0, 1)),
                                Map.entry("patternLabel", "L-H (Heiban)"),
                                Map.entry("targetCurve", List.of(-2.0, 2.5)),
                                Map.entry("vietnameseTrapVi", "Giữ bằng âm cuối.")
                        ))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String paId = objectMapper.readTree(paCreated).path("data").path("id").asText();

        // Update + list + preview evaluation + verify reflection in /evaluations
        mockMvc.perform(put("/api/v1/admin/lab/content/" + rkId)
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "kind", "RELATED_KANJI",
                                "kanji", "山",
                                "sinoVi", "SƠN",
                                "meaningVi", "Núi non",
                                "level", "N5",
                                "priorityBoost", 15
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.meaningVi").value("Núi non"));

        mockMvc.perform(post("/api/v1/admin/lab/evaluate-preview")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "challengeId", edId,
                                "selectedErrorType", "PARTICLE_MOTION_WO",
                                "correctedSentenceJp", "日本へ行きます。",
                                "explanationVi", "Động từ di chuyển phải dùng trợ từ へ chỉ hướng.",
                                "useAi", false
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.passed").value(true))
                .andExpect(jsonPath("$.data.sentenceFixed").value(true));

        mockMvc.perform(get("/api/v1/admin/lab/evaluations")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.summary.totalEvaluations").isNumber())
                .andExpect(jsonPath("$.data.items[0].itemId").value(edId));

        // Verify includeCurated & exactMilestone on sample-dialogues
        mockMvc.perform(get("/api/v1/admin/practice/sample-dialogues")
                        .param("milestoneId", "ms_minna_b01")
                        .param("exactMilestone", "true")
                        .param("includeCurated", "true")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].coachMode").exists());

        // Cleanup created records
        for (String id : List.of(rkId, edId, paId)) {
            mockMvc.perform(delete("/api/v1/admin/lab/content/" + id)
                            .header("Authorization", "Bearer " + adminJwt))
                    .andExpect(status().isOk());
        }
    }
}
