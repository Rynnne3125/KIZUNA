package com.kizuna;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.dto.request.AiAppealCreateRequest;
import com.kizuna.dto.request.AiAuditResolveRequest;
import com.kizuna.dto.request.AiRoleplayTurnRequest;
import com.kizuna.dto.request.LoginRequest;
import com.kizuna.dto.request.RegisterRequest;
import com.kizuna.repository.CurriculumRepository;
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

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Phase4IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserSrsRepository userSrsRepository;

    @Autowired
    private CurriculumRepository curriculumRepository;

    @MockitoBean
    private UserFirestoreRepository userFirestoreRepository;

    private String adminToken;
    private String userToken;

    @BeforeEach
    void setUp() throws Exception {
        adminToken = login("admin", "admin123");
        userToken = login("user", "user123");
    }

    private String login(String username, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(username, password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("token").asText();
    }

    @Test
    void auditJsonlExportRequiresAdminAndStripsPiiAndPendingRows() throws Exception {
        // Security checks
        mockMvc.perform(get("/api/v1/admin/ai/audit-queue/export-jsonl"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/ai/audit-queue/export-jsonl")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        // Submit two appeals: one will remain PENDING, one will be RESOLVED
        AiAppealCreateRequest resolvedReq = new AiAppealCreateRequest();
        resolvedReq.setMilestoneId("ms_minna_b06");
        resolvedReq.setStudentInput("昨日ご飯を食べました secret@example.com");
        resolvedReq.setAiFeedback("Chưa khớp từ gốc 食べる");
        resolvedReq.setAiScore(5);
        resolvedReq.setStudentReason("Tôi đã chia thể quá khứ đúng");
        resolvedReq.setModelVersion("kizuna-local-1.2");

        MvcResult createdResolved = mockMvc.perform(post("/api/v1/ai/appeals")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(resolvedReq)))
                .andExpect(status().isCreated())
                .andReturn();
        String resolvedId = objectMapper.readTree(createdResolved.getResponse().getContentAsString())
                .path("data").path("id").asText();

        AiAppealCreateRequest pendingReq = new AiAppealCreateRequest();
        pendingReq.setMilestoneId("ms_minna_b01");
        pendingReq.setStudentInput("PENDING_SHOULD_NOT_EXPORT");
        pendingReq.setStudentReason("Chờ admin duyệt");
        mockMvc.perform(post("/api/v1/ai/appeals")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(pendingReq)))
                .andExpect(status().isCreated());

        AiAuditResolveRequest resolveBody = new AiAuditResolveRequest("APPROVE", 25, "Chấp nhận câu chia thể đúng");
        resolveBody.setErrorCategory("CONJUGATION");
        resolveBody.setModelVersion("kizuna-local-1.2");

        mockMvc.perform(post("/api/v1/admin/ai/audit-queue/" + resolvedId + "/resolve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(resolveBody)))
                .andExpect(status().isOk());

        MvcResult exportRes = mockMvc.perform(get("/api/v1/admin/ai/audit-queue/export-jsonl")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("kizuna_ai_audit_dataset.jsonl")))
                .andReturn();

        String jsonl = exportRes.getResponse().getContentAsString();
        assertFalse(jsonl.isBlank(), "Exported JSONL should contain the resolved row");
        assertFalse(jsonl.contains("PENDING_SHOULD_NOT_EXPORT"), "Pending audits must not be exported");
        assertFalse(jsonl.contains("secret@example.com"), "Email PII must be redacted");
        assertFalse(jsonl.contains("\"username\""), "Username field must be excluded");
        assertFalse(jsonl.contains("\"userId\""), "Raw userId field must be excluded");

        boolean foundResolved = false;
        for (String line : jsonl.split("\\R")) {
            if (line.isBlank()) continue;
            JsonNode row = objectMapper.readTree(line);
            assertTrue(row.path("pseudoUserHash").asText().startsWith("anon_"));
            if (resolvedId.equals(row.path("id").asText())) {
                foundResolved = true;
                assertEquals("CONJUGATION", row.path("errorCategory").asText());
                assertEquals("kizuna-local-1.2", row.path("modelVersion").asText());
                assertEquals("APPROVED", row.path("adminDecision").asText());
            }
        }
        assertTrue(foundResolved, "Resolved appeal should appear in JSONL export");
    }

    @Test
    void multiTurnRoleplayRequiresAuthBranchesRepliesAndSummarizes() throws Exception {
        AiRoleplayTurnRequest unauthReq = new AiRoleplayTurnRequest();
        unauthReq.setStudentInput("はじめまして。");
        mockMvc.perform(post("/api/v1/ai/sensei/roleplay-turn")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(unauthReq)))
                .andExpect(status().isUnauthorized());

        AiRoleplayTurnRequest priceReq = new AiRoleplayTurnRequest();
        priceReq.setMilestoneId("ms_minna_b03");
        priceReq.setMilestoneTitle("Mua sắm");
        priceReq.setScenarioTitle("Gọi món");
        priceReq.setTurnNumber(1);
        priceReq.setMaxTurns(3);
        priceReq.setStudentInput("すみません、これはいくらですか。");

        MvcResult r1 = mockMvc.perform(post("/api/v1/ai/sensei/roleplay-turn")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(priceReq)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode d1 = objectMapper.readTree(r1.getResponse().getContentAsString()).path("data");

        AiRoleplayTurnRequest greetReq = new AiRoleplayTurnRequest();
        greetReq.setMilestoneId("ms_minna_b01");
        greetReq.setMilestoneTitle("Chào hỏi");
        greetReq.setScenarioTitle("Làm quen");
        greetReq.setTurnNumber(1);
        greetReq.setMaxTurns(3);
        greetReq.setStudentInput("初めまして。私はアンです。よろしくお願いします。");

        MvcResult r2 = mockMvc.perform(post("/api/v1/ai/sensei/roleplay-turn")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(greetReq)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode d2 = objectMapper.readTree(r2.getResponse().getContentAsString()).path("data");

        assertNotEquals(d1.path("replyJp").asText(), d2.path("replyJp").asText(),
                "Different learner inputs must trigger different partner replies");
        assertTrue(d1.path("replyJp").asText().contains("500円"));

        // Final turn triggers session summary
        AiRoleplayTurnRequest finalReq = new AiRoleplayTurnRequest();
        finalReq.setMilestoneId("ms_minna_b03");
        finalReq.setTurnNumber(3);
        finalReq.setMaxTurns(3);
        finalReq.setPriorScores(List.of(8, 9));
        finalReq.setStudentInput("ありがとうございます。よろしくお願いします。");

        MvcResult r3 = mockMvc.perform(post("/api/v1/ai/sensei/roleplay-turn")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(finalReq)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode d3 = objectMapper.readTree(r3.getResponse().getContentAsString()).path("data");
        assertTrue(d3.path("sessionCompleted").asBoolean());
        assertTrue(d3.path("finalSummary").has("averageScore"));
    }

    @Test
    void communityArenaFlowEnforcesRbacHostStartScoringAndSrsSync() throws Exception {
        mockMvc.perform(get("/api/v1/arena/sets")).andExpect(status().isUnauthorized());

        // Non-admin learner cannot author quiz sets
        mockMvc.perform(post("/api/v1/admin/arena/sets")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Blocked"))))
                .andExpect(status().isForbidden());

        // Admin loads whitelist options & creates a customized community quiz set
        MvcResult poolRes = mockMvc.perform(get("/api/v1/admin/arena/whitelist-options?milestoneIds=ms_minna_b01")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode poolData = objectMapper.readTree(poolRes.getResponse().getContentAsString()).path("data");
        List<String> vocabIds = new java.util.ArrayList<>();
        poolData.path("vocabulary").forEach(n -> {
            if (vocabIds.size() < 4) vocabIds.add(n.path("id").asText());
        });
        List<String> grammarIds = new java.util.ArrayList<>();
        poolData.path("grammar").forEach(n -> {
            if (grammarIds.size() < 2) grammarIds.add(n.path("id").asText());
        });
        assertTrue(vocabIds.size() + grammarIds.size() >= 4, "Expected at least 4 whitelist items in ms_minna_b01");

        MvcResult createSetRes = mockMvc.perform(post("/api/v1/admin/arena/sets")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Bài tập lớn N5 Arena Test",
                                "description", "Kiểm tra tổng hợp",
                                "level", "N5",
                                "milestoneIds", List.of("ms_minna_b01"),
                                "vocabWhitelistIds", vocabIds,
                                "grammarWhitelistIds", grammarIds,
                                "questionCount", 4,
                                "secondsPerQuestion", 20,
                                "published", true
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String setId = objectMapper.readTree(createSetRes.getResponse().getContentAsString())
                .path("data").path("id").asText();

        // Register second learner
        String suffix = UUID.randomUUID().toString().substring(0, 6);
        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new RegisterRequest("Hoc Vien Hai", "arena_" + suffix + "@kizuna.test", "Passw0rd!123"))))
                .andExpect(status().isCreated())
                .andReturn();
        String studentToken = objectMapper.readTree(regRes.getResponse().getContentAsString())
                .path("data").path("token").asText();
        String studentId = objectMapper.readTree(regRes.getResponse().getContentAsString())
                .path("data").path("userId").asText();

        // First user opens room -> becomes host
        MvcResult roomRes = mockMvc.perform(post("/api/v1/arena/rooms")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("quizSetId", setId))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode roomNode = objectMapper.readTree(roomRes.getResponse().getContentAsString()).path("data");
        String roomId = roomNode.path("id").asText();
        String roomCode = roomNode.path("roomCode").asText();
        assertTrue(roomNode.path("isHost").asBoolean());
        assertEquals(6, roomCode.length());

        // Second user joins via roomCode
        MvcResult joinRes = mockMvc.perform(post("/api/v1/arena/rooms/join")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("roomCode", roomCode))))
                .andExpect(status().isOk())
                .andReturn();
        assertFalse(objectMapper.readTree(joinRes.getResponse().getContentAsString()).path("data").path("isHost").asBoolean());

        // Non-host cannot start
        mockMvc.perform(post("/api/v1/arena/rooms/" + roomId + "/start")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());

        // Host cannot start while another participant is not ready
        mockMvc.perform(post("/api/v1/arena/rooms/" + roomId + "/start")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isBadRequest());

        // Student clicks Ready -> Host starts
        mockMvc.perform(post("/api/v1/arena/rooms/" + roomId + "/ready")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("ready", true))))
                .andExpect(status().isOk());

        MvcResult startedRes = mockMvc.perform(post("/api/v1/arena/rooms/" + roomId + "/start")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode startedRoom = objectMapper.readTree(startedRes.getResponse().getContentAsString()).path("data");
        assertEquals("PLAYING", startedRoom.path("status").asText());
        assertTrue(startedRoom.path("currentQuestion").path("correctOptionId").isMissingNode(),
                "Correct answer option must not leak before submission");

        // Student answers all 4 questions (force at least 1 wrong via TIMEOUT to verify SRS sync)
        for (int i = 0; i < 4; i++) {
            MvcResult snapRes = mockMvc.perform(get("/api/v1/arena/rooms/" + roomId)
                            .header("Authorization", "Bearer " + studentToken))
                    .andExpect(status().isOk())
                    .andReturn();
            String qId = objectMapper.readTree(snapRes.getResponse().getContentAsString())
                    .path("data").path("currentQuestion").path("id").asText();
            mockMvc.perform(post("/api/v1/arena/rooms/" + roomId + "/answer")
                            .header("Authorization", "Bearer " + studentToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "questionId", qId,
                                    "selectedOptionId", i == 0 ? "TIMEOUT" : "A",
                                    "responseTimeMs", 1500
                            ))))
                    .andExpect(status().isOk());
        }

        // Verify student finished view contains errorAnalysis & save-weak-to-srs persists to FSRS-5
        MvcResult finalRes = mockMvc.perform(get("/api/v1/arena/rooms/" + roomId)
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode finalData = objectMapper.readTree(finalRes.getResponse().getContentAsString()).path("data");
        assertTrue(finalData.path("me").path("finished").asBoolean());
        assertTrue(finalData.path("errorAnalysis").path("missedQuestions").size() >= 1);

        MvcResult syncRes = mockMvc.perform(post("/api/v1/arena/rooms/" + roomId + "/save-weak-to-srs")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andReturn();
        int savedCount = objectMapper.readTree(syncRes.getResponse().getContentAsString())
                .path("data").path("savedCount").asInt();
        assertTrue(savedCount >= 1);
        assertFalse(userSrsRepository.findByUserId(studentId).isEmpty());

        // Non-host cannot force-finish or close room; host can finish and close cleanly
        mockMvc.perform(post("/api/v1/arena/rooms/" + roomId + "/finish")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/v1/arena/rooms/" + roomId)
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/arena/rooms/" + roomId + "/finish")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/v1/arena/rooms/" + roomId)
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk());

        // Solo quick-start enters PLAYING immediately and must NOT clutter GET /api/v1/arena/rooms
        MvcResult soloRes = mockMvc.perform(post("/api/v1/arena/rooms")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("quizSetId", setId, "autoStartSolo", true))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode soloData = objectMapper.readTree(soloRes.getResponse().getContentAsString()).path("data");
        String soloRoomId = soloData.path("id").asText();
        assertEquals("PLAYING", soloData.path("status").asText());
        assertTrue(soloData.path("solo").asBoolean());

        MvcResult openRoomsRes = mockMvc.perform(get("/api/v1/arena/rooms")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andReturn();
        String openRoomsBody = openRoomsRes.getResponse().getContentAsString();
        assertFalse(openRoomsBody.contains(soloRoomId), "Solo/PLAYING rooms must not appear in open lobby");
    }
}
