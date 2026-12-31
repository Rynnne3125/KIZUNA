package com.kizuna;

import com.fasterxml.jackson.databind.JsonNode;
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

import java.util.Map;

import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class SavedSrsCardsIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private UserFirestoreRepository userFirestoreRepository;

    private String userToken;
    private String adminToken;

    @BeforeEach
    void setUp() throws Exception {
        MvcResult uRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("user", "user123"))))
                .andExpect(status().isOk())
                .andReturn();
        userToken = objectMapper.readTree(uRes.getResponse().getContentAsString())
                .path("data").path("token").asText();

        MvcResult aRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("admin", "admin123"))))
                .andExpect(status().isOk())
                .andReturn();
        adminToken = objectMapper.readTree(aRes.getResponse().getContentAsString())
                .path("data").path("token").asText();
    }

    @Test
    @DisplayName("Save/unlearned/delete lifecycle works for VOCABULARY, GRAMMAR, and KANJI across USER and ADMIN")
    void saveReviewAndDeleteCardsAcrossTypes() throws Exception {
        String vocabId = "saved_test_vocab_" + System.currentTimeMillis();
        String grammarId = "saved_test_grammar_" + System.currentTimeMillis();
        String kanjiId = "saved_test_kanji_" + System.currentTimeMillis();

        // Unauthenticated save must fail with 401
        mockMvc.perform(post("/api/v1/user/srs/save")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("itemId", vocabId, "itemType", "VOCABULARY"))))
                .andExpect(status().isUnauthorized());

        // Invalid itemType must fail with 400
        mockMvc.perform(post("/api/v1/user/srs/save")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("itemId", vocabId, "itemType", "INVALID"))))
                .andExpect(status().isBadRequest());

        // Save vocabulary as SAVED -> repetitionLevel 0, appears in /today immediately
        mockMvc.perform(post("/api/v1/user/srs/save")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "itemId", vocabId,
                                "itemType", "VOCABULARY",
                                "source", "SAVED",
                                "title", "約束",
                                "subtitle", "やくそく",
                                "meaningVi", "Lời hứa",
                                "level", "N4"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.repetitionLevel", is(0)))
                .andExpect(jsonPath("$.data.failedQueue", is(false)))
                .andExpect(jsonPath("$.data.title", is("約束")));

        // Save grammar as UNLEARNED -> failedQueue = true, failedCount = 1
        mockMvc.perform(post("/api/v1/user/srs/save")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "itemId", grammarId,
                                "itemType", "GRAMMAR",
                                "source", "UNLEARNED",
                                "title", "〜てみる",
                                "meaningVi", "Thử làm gì"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.failedQueue", is(true)))
                .andExpect(jsonPath("$.data.failedCount", is(1)));

        // Admin account can also save & read /api/v1/user/srs/**
        mockMvc.perform(post("/api/v1/user/srs/save")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "itemId", kanjiId,
                                "itemType", "KANJI",
                                "title", "休",
                                "subtitle", "HƯU",
                                "meaningVi", "Nghỉ ngơi"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemType", is("KANJI")));

        // Both vocabId and grammarId appear in /today
        MvcResult todayRes = mockMvc.perform(get("/api/v1/user/srs/today")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andReturn();
        String todayJson = todayRes.getResponse().getContentAsString();
        assertTrue(todayJson.contains(vocabId));
        assertTrue(todayJson.contains(grammarId));

        // Delete vocabId removes it from /all
        mockMvc.perform(delete("/api/v1/user/srs/" + vocabId)
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk());

        MvcResult allRes = mockMvc.perform(get("/api/v1/user/srs/all")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andReturn();
        assertFalse(allRes.getResponse().getContentAsString().contains(vocabId));
        assertTrue(allRes.getResponse().getContentAsString().contains(grammarId));
    }

    @Test
    @DisplayName("Immersion save-word queues word for review without falsely classifying it as KNOWN")
    void immersionSaveWordIsNotPrematurelyKnown() throws Exception {
        MvcResult analyzeBefore = mockMvc.perform(post("/api/v1/immersion/analyze")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("text", "電車に乗ります。", "learnerLevel", "N5"))))
                .andExpect(status().isOk())
                .andReturn();

        String vocabId = "";
        for (JsonNode tok : objectMapper.readTree(analyzeBefore.getResponse().getContentAsString()).path("data").path("tokens")) {
            if ("電車".equals(tok.path("surface").asText()) && !tok.path("vocabId").asText().isBlank()) {
                vocabId = tok.path("vocabId").asText();
                break;
            }
        }
        assertFalse(vocabId.isBlank(), "Expected curriculum vocabId for 電車");

        mockMvc.perform(post("/api/v1/immersion/save-word")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("vocabId", vocabId, "surface", "電車"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.algorithm", is("FSRS5")))
                .andExpect(jsonPath("$.data.repetitionLevel", is(0)));

        MvcResult analyzeAfter = mockMvc.perform(post("/api/v1/immersion/analyze")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("text", "電車に乗ります。", "learnerLevel", "N5"))))
                .andExpect(status().isOk())
                .andReturn();
        for (JsonNode tok : objectMapper.readTree(analyzeAfter.getResponse().getContentAsString()).path("data").path("tokens")) {
            if ("電車".equals(tok.path("surface").asText())) {
                assertNotEquals("KNOWN", tok.path("bucket").asText(), "Newly saved word must not be prematurely marked KNOWN");
            }
        }
    }
}
