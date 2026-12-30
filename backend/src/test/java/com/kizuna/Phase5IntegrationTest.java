package com.kizuna;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.dto.request.LoginRequest;
import com.kizuna.model.UserSrsItem;
import com.kizuna.repository.UserFirestoreRepository;
import com.kizuna.repository.UserSrsRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Phase5IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserSrsRepository userSrsRepository;

    @MockitoBean
    private UserFirestoreRepository userFirestoreRepository;

    private String userToken;

    @BeforeEach
    void setUp() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("user", "user123"))))
                .andExpect(status().isOk())
                .andReturn();
        userToken = objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("token").asText();
    }

    @Test
    void knowledgeGraphReturnsHighYieldKanjiPriorityAndRequiresAuth() throws Exception {
        mockMvc.perform(get("/api/v1/knowledge-graph/priority"))
                .andExpect(status().isUnauthorized());

        MvcResult res = mockMvc.perform(get("/api/v1/knowledge-graph/priority?limit=5")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode data = objectMapper.readTree(res.getResponse().getContentAsString()).path("data");
        assertTrue(data.path("totalGraphKanjiNodes").asInt() > 1000, "Expected full curriculum kanji graph");
        assertEquals(5, data.path("priorityNodes").size());
        assertTrue(data.path("priorityNodes").path(0).path("vocabCount").asInt() > 0);
        assertFalse(data.path("priorityNodes").path(0).path("reasonVi").asText().isBlank());
    }

    @Test
    void protegeEffectChallengeAndAuditorDistinguishGoodFromWeakCorrections() throws Exception {
        mockMvc.perform(post("/api/v1/ai/protege/challenge"))
                .andExpect(status().isUnauthorized());

        MvcResult chRes = mockMvc.perform(post("/api/v1/ai/protege/challenge")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("errorType", "PARTICLE_MOTION_WO"))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode ch = objectMapper.readTree(chRes.getResponse().getContentAsString()).path("data");
        String id = ch.path("id").asText();
        assertEquals("prt_motion_wo_01", id);

        // Good correction & explanation -> passed
        MvcResult goodRes = mockMvc.perform(post("/api/v1/ai/protege/audit")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "challengeId", id,
                                "selectedErrorType", "PARTICLE_MOTION_WO",
                                "correctedSentenceJp", "明日電車で東京へ行きます。",
                                "explanationVi", "Động từ di chuyển 行きます phải đi với trợ từ へ hoặc に chỉ đích đến."
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode good = objectMapper.readTree(goodRes.getResponse().getContentAsString()).path("data");
        assertTrue(good.path("passed").asBoolean());
        assertTrue(good.path("auditScore").asInt() >= 8);

        // Weak/wrong correction -> not passed
        MvcResult badRes = mockMvc.perform(post("/api/v1/ai/protege/audit")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "challengeId", id,
                                "selectedErrorType", "POLITENESS",
                                "correctedSentenceJp", "明日電車で東京を行きます。",
                                "explanationVi", "sai roi"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode bad = objectMapper.readTree(badRes.getResponse().getContentAsString()).path("data");
        assertFalse(bad.path("passed").asBoolean());
    }

    @Test
    void immersionAnalyzeClassifiesTokensAndSavesWordIntoFsrs5Queue() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/immersion/analyze")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "text", "次の電車は新宿行きです。出口は右側です。",
                                "learnerLevel", "N5"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode data = objectMapper.readTree(res.getResponse().getContentAsString()).path("data");
        assertTrue(data.path("tokens").size() >= 6);
        assertTrue(data.path("iPlusOneCount").asInt() + data.path("advancedCount").asInt() > 0);

        // Save first non-functional token with vocabId
        String vocabId = "";
        String surface = "電車";
        for (JsonNode tok : data.path("tokens")) {
            if (!tok.path("vocabId").asText().isBlank()) {
                vocabId = tok.path("vocabId").asText();
                surface = tok.path("baseForm").asText();
                break;
            }
        }
        MvcResult saveRes = mockMvc.perform(post("/api/v1/immersion/save-word")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("vocabId", vocabId, "surface", surface))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode saved = objectMapper.readTree(saveRes.getResponse().getContentAsString()).path("data");
        assertEquals("FSRS5", saved.path("algorithm").asText());
        assertFalse(userSrsRepository.findByUserId("2").isEmpty());
    }
}
