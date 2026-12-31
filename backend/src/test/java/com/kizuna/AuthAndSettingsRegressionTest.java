package com.kizuna;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.dto.request.AiAppealCreateRequest;
import com.kizuna.dto.request.AiSenseiEvaluateRequest;
import com.kizuna.dto.request.LoginRequest;
import com.kizuna.dto.request.RegisterRequest;
import com.kizuna.model.SystemSettings;
import com.kizuna.model.User;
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
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
public class AuthAndSettingsRegressionTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private UserFirestoreRepository userFirestoreRepository;

    private String adminToken;

    @BeforeEach
    void setUp() throws Exception {
        LoginRequest adminLogin = new LoginRequest("admin", "admin123");
        MvcResult adminResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(adminLogin)))
                .andExpect(status().isOk())
                .andReturn();
        adminToken = objectMapper.readTree(adminResult.getResponse().getContentAsString())
                .path("data").path("token").asText();

        // Ensure default settings are open before each test
        SystemSettings defaults = new SystemSettings();
        defaults.setMaintenanceMode(false);
        defaults.setAllowNewRegistrations(true);
        defaults.setAiSenseiEnabled(true);
        mockMvc.perform(put("/api/v1/admin/settings")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(defaults)))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Registration rejects Gmail/phone in fullName, succeeds for valid user, and blocks duplicate email")
    void registerValidationAndDuplicateEmailCheck() throws Exception {
        // 1. Reject email in fullName
        RegisterRequest emailAsName = new RegisterRequest("tester@gmail.com", "valid1@example.com", "Strong@123");
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emailAsName)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("email")));

        // 2. Reject phone number in fullName
        RegisterRequest phoneAsName = new RegisterRequest("0912345678", "valid2@example.com", "Strong@123");
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(phoneAsName)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("số điện thoại")));

        // 3. Register valid Vietnamese name
        String uniqueEmail = "learner_" + System.currentTimeMillis() + "@example.com";
        when(userFirestoreRepository.saveUser(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            return u.getId() != null ? u.getId() : "usr_mock_1";
        });

        RegisterRequest validReq = new RegisterRequest("Nguyễn Văn An", uniqueEmail, "Strong@123");
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.email", is(uniqueEmail)))
                .andExpect(jsonPath("$.data.token", not(emptyOrNullString())));

        // 4. check-email reports exists = true
        mockMvc.perform(get("/api/v1/auth/check-email").param("email", uniqueEmail))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.exists", is(true)));

        // 5. Duplicate email registration returns 409 Conflict
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("đã được đăng ký")));
    }

    @Test
    @DisplayName("Admin createUser validates fullName & rejects duplicate email")
    void adminCreateUserValidationAndDuplicateRejection() throws Exception {
        User badName = new User(null, "bad", "Pass@123", "0987654321", "badname@example.com", "ROLE_USER", true);
        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badName)))
                .andExpect(status().isBadRequest());

        String uniqueEmail = "admin_created_" + System.currentTimeMillis() + "@example.com";
        when(userFirestoreRepository.saveUser(any(User.class))).thenReturn("usr_admin_created_1");
        User validUser = new User(null, "hocvienmoi", "Pass@123", "Trần Minh Quân", uniqueEmail, "ROLE_USER", true);

        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validUser)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.email", is(uniqueEmail)));

        // Duplicate email must fail with 409
        mockMvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validUser)))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("System settings switches persist and enforce allowNewRegistrations and aiSenseiEnabled")
    void systemSettingsSwitchesEnforced() throws Exception {
        // Turn OFF both allowNewRegistrations and aiSenseiEnabled
        SystemSettings closed = new SystemSettings();
        closed.setMaintenanceMode(false);
        closed.setAllowNewRegistrations(false);
        closed.setAiSenseiEnabled(false);

        mockMvc.perform(put("/api/v1/admin/settings")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(closed)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.allowNewRegistrations", is(false)))
                .andExpect(jsonPath("$.data.aiSenseiEnabled", is(false)));

        // Verify persisted on admin settings, public status, and synced AI runtime config
        mockMvc.perform(get("/api/v1/admin/settings").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.allowNewRegistrations", is(false)))
                .andExpect(jsonPath("$.data.aiSenseiEnabled", is(false)));

        mockMvc.perform(get("/api/v1/system/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.allowNewRegistrations", is(false)))
                .andExpect(jsonPath("$.data.aiSenseiEnabled", is(false)))
                .andExpect(jsonPath("$.data.updatedAt", not(emptyOrNullString())));

        mockMvc.perform(get("/api/v1/admin/ai/config").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.senseiEnabled", is(false)));

        // Registration must be blocked with 403
        RegisterRequest reg = new RegisterRequest("Lê Văn Bình", "blocked_" + System.currentTimeMillis() + "@example.com", "Strong@123");
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isForbidden());

        // Quest 4 AI Sensei evaluate & appeal require JWT (401 when unauthenticated) and respect 503 switch when authenticated
        AiSenseiEvaluateRequest evalReq = new AiSenseiEvaluateRequest();
        evalReq.setMilestoneId("ms_minna_b01");
        evalReq.setStudentInput("私は学生です。");
        mockMvc.perform(post("/api/v1/ai/sensei/evaluate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(evalReq)))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/ai/sensei/evaluate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(evalReq)))
                .andExpect(status().isServiceUnavailable());

        AiAppealCreateRequest appealReq = new AiAppealCreateRequest();
        appealReq.setMilestoneId("ms_minna_b01");
        appealReq.setStudentInput("私は学生です。");
        appealReq.setStudentReason("Xin xem lại");
        mockMvc.perform(post("/api/v1/ai/appeals")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(appealReq)))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/ai/appeals")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(appealReq)))
                .andExpect(status().isServiceUnavailable());

        // Restore both to true
        closed.setAllowNewRegistrations(true);
        closed.setAiSenseiEnabled(true);
        mockMvc.perform(put("/api/v1/admin/settings")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(closed)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.allowNewRegistrations", is(true)))
                .andExpect(jsonPath("$.data.aiSenseiEnabled", is(true)));
    }

    @Test
    @DisplayName("Grammar curriculum contains zero [INFO] placeholder strings and supports bulk CSV/JSON import")
    void grammarContainsNoInfoPlaceholders() throws Exception {
        MvcResult res = mockMvc.perform(get("/api/v1/admin/grammar")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode data = objectMapper.readTree(res.getResponse().getContentAsString()).path("data");
        for (JsonNode item : data) {
            String nuance = item.path("nuanceReason").asText("");
            assertFalse(nuance.contains("[INFO]"), "Found [INFO] in nuanceReason for " + item.path("id").asText());
        }

        // Verify /api/v1/admin/grammar/bulk works cleanly
        com.kizuna.model.GrammarItem g = new com.kizuna.model.GrammarItem();
        g.setPattern("〜てみる");
        g.setTitleVi("Thử làm V");
        g.setLevel("N4");
        g.setMilestoneId("ms_minna_b40");

        mockMvc.perform(post("/api/v1/admin/grammar/bulk")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(List.of(g))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.importedCount", is(1)))
                .andExpect(jsonPath("$.data.items[0].pattern", is("〜てみる")));
    }

    @Test
    @DisplayName("Admin can view and update full JLPT exam questionSets with automatic count recomputation")
    void adminExamDetailAndQuestionSetsRoundTrip() throws Exception {
        String examId = "exam_reg_test_" + System.currentTimeMillis();
        Map<String, Object> q1 = Map.of(
                "id", "q1",
                "index", 1,
                "question", "あした <u>ともだち</u> に あいます。",
                "options", List.of(
                        Map.of("id", "1", "value", "友達"),
                        Map.of("id", "2", "value", "先生")
                ),
                "correctAnswer", "1",
                "explanation", "友達 đọc là ともだち"
        );
        Map<String, Object> qs1 = new java.util.LinkedHashMap<>();
        qs1.put("id", "qs1");
        qs1.put("index", 1);
        qs1.put("part", 1);
        qs1.put("title", "問題 1");
        qs1.put("questions", List.of(q1));

        Map<String, Object> payload = new java.util.LinkedHashMap<>();
        payload.put("id", examId);
        payload.put("label", "Đề JLPT N5 Test");
        payload.put("level", "N5");
        payload.put("durationMinutes", 105);
        payload.put("questionSets", List.of(qs1));

        mockMvc.perform(put("/api/v1/admin/exams/" + examId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id", is(examId)))
                .andExpect(jsonPath("$.data.totalQuestions", is(1)))
                .andExpect(jsonPath("$.data.explanationCount", is(1)))
                .andExpect(jsonPath("$.data.questionSets[0].questions[0].correctAnswer", is("1")));

        mockMvc.perform(get("/api/v1/admin/exams/" + examId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.label", is("Đề JLPT N5 Test")))
                .andExpect(jsonPath("$.data.questionSets[0].title", is("問題 1")));

        // Verify real JLPT exam bank (105 exams) is loaded from docs/exams/ and full questions load lazily
        mockMvc.perform(get("/api/v1/admin/exams")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()", greaterThanOrEqualTo(105)));

        mockMvc.perform(get("/api/v1/admin/exams/onjlpt_n5_n5-mock-test-2")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.level", is("N5")))
                .andExpect(jsonPath("$.data.totalQuestions", greaterThanOrEqualTo(90)))
                .andExpect(jsonPath("$.data.questionSets.length()", greaterThanOrEqualTo(10)));

        // Verify upload-audio endpoint rejects non-audio files with 400
        org.springframework.mock.web.MockMultipartFile badFile = new org.springframework.mock.web.MockMultipartFile(
                "file", "notes.txt", "text/plain", "not audio".getBytes()
        );
        mockMvc.perform(multipart("/api/v1/admin/exams/upload-audio")
                        .file(badFile)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Admin OneSignal notifications support immediate, scheduled, daily, all and selected recipients")
    void adminOneSignalNotificationsCrudAndValidation() throws Exception {
        // 1. Selected users without recipients must fail with 400
        Map<String, Object> invalidSelected = Map.of(
                "title", "Test",
                "message", "Missing users",
                "deliveryType", "IMMEDIATE",
                "audienceType", "SELECTED_USERS",
                "recipientUserIds", List.of()
        );
        mockMvc.perform(post("/api/v1/admin/notifications")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidSelected)))
                .andExpect(status().isBadRequest());

        // 2. Immediate send to ALL
        Map<String, Object> immediateAll = Map.of(
                "title", "Thông báo ngay",
                "message", "Chúc bạn học tốt!",
                "deliveryType", "IMMEDIATE",
                "audienceType", "ALL"
        );
        mockMvc.perform(post("/api/v1/admin/notifications")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(immediateAll)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.deliveryType", is("IMMEDIATE")))
                .andExpect(jsonPath("$.data.audienceType", is("ALL")))
                .andExpect(jsonPath("$.data.sentCount", is(1)));

        // 3. Scheduled send to SELECTED_USERS
        Map<String, Object> scheduledSelected = Map.of(
                "title", "Hẹn giờ thi thử",
                "message", "Chuẩn bị vào phòng thi JLPT!",
                "deliveryType", "SCHEDULED",
                "audienceType", "SELECTED_USERS",
                "recipientUserIds", List.of("user_01", "user_02"),
                "recipientLabels", List.of("Học viên 1", "Học viên 2"),
                "scheduledAt", "2027-01-01T12:00:00Z"
        );
        mockMvc.perform(post("/api/v1/admin/notifications")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(scheduledSelected)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status", is("SCHEDULED")))
                .andExpect(jsonPath("$.data.recipientUserIds.length()", is(2)));

        // 4. Daily recurring campaign: create -> pause -> trigger -> delete
        Map<String, Object> dailyReq = Map.of(
                "title", "Nhắc học mỗi tối",
                "message", "Ôn 5 phút SRS giữ chuỗi Streak!",
                "deliveryType", "DAILY",
                "audienceType", "ALL",
                "dailyTime", "20:00"
        );
        MvcResult dailyRes = mockMvc.perform(post("/api/v1/admin/notifications")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dailyReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status", is("ACTIVE_DAILY")))
                .andExpect(jsonPath("$.data.dailyTime", is("20:00")))
                .andReturn();
        String dailyId = objectMapper.readTree(dailyRes.getResponse().getContentAsString())
                .path("data").path("id").asText();

        mockMvc.perform(patch("/api/v1/admin/notifications/" + dailyId + "/toggle")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("active", false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("PAUSED")));

        mockMvc.perform(post("/api/v1/admin/notifications/" + dailyId + "/trigger")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sentCount", is(1)));

        mockMvc.perform(get("/api/v1/admin/notifications")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.campaigns.length()", greaterThanOrEqualTo(3)));

        mockMvc.perform(delete("/api/v1/admin/notifications/" + dailyId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("A.I. Lesson Challenge validates 8-20 question bounds and generates structured 4-option MCQs")
    void aiLessonChallengeValidationAndGeneration() throws Exception {
        List<Map<String, Object>> sampleItems = List.of(
                Map.of("term", "約束", "reading", "やくそく", "meaning", "Lời hứa, cuộc hẹn", "exampleJp", "友達と約束をしました。", "exampleVi", "Tôi đã hẹn với bạn."),
                Map.of("term", "挨拶", "reading", "あいさつ", "meaning", "Chào hỏi", "exampleJp", "毎朝先生に挨拶します。", "exampleVi", "Mỗi sáng tôi chào thầy."),
                Map.of("term", "準備", "reading", "じゅんび", "meaning", "Chuẩn bị", "exampleJp", "旅行の準備をします。", "exampleVi", "Tôi chuẩn bị cho chuyến du lịch."),
                Map.of("term", "練習", "reading", "れんしゅう", "meaning", "Luyện tập", "exampleJp", "毎日日本語を練習します。", "exampleVi", "Mỗi ngày tôi luyện tiếng Nhật.")
        );

        // Out-of-bounds questionCount (< 8) must fail with 400
        Map<String, Object> tooFew = Map.of(
                "kind", "VOCAB",
                "level", "N4",
                "bookName", "Minna no Nihongo",
                "unitTitle", "Bài 26",
                "difficulty", "EASY",
                "questionCount", 5,
                "allowOutOfLevelVocab", false,
                "items", sampleItems
        );
        // Unauthenticated call must fail with 401
        mockMvc.perform(post("/api/v1/ai/lesson-challenge")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(tooFew)))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/ai/lesson-challenge")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(tooFew)))
                .andExpect(status().isBadRequest());

        // Valid request with 10 questions and allowOutOfLevelVocab=true succeeds
        Map<String, Object> validReq = Map.of(
                "kind", "VOCAB",
                "level", "N4",
                "bookName", "Minna no Nihongo",
                "unitTitle", "Bài 26",
                "difficulty", "HARD",
                "questionCount", 10,
                "allowOutOfLevelVocab", true,
                "items", sampleItems
        );
        mockMvc.perform(post("/api/v1/ai/lesson-challenge")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.difficulty", is("HARD")))
                .andExpect(jsonPath("$.data.allowOutOfLevelVocab", is(true)))
                .andExpect(jsonPath("$.data.questions.length()", is(10)))
                .andExpect(jsonPath("$.data.questions[0].options.length()", is(4)));
    }

    @Test
    @DisplayName("firebase-exchange resolves legacy custom-token session by UID when email claim is absent and rejects disabled accounts")
    void firebaseExchangeResolvesUidWithoutEmailClaim() throws Exception {
        String uid = "usr_legacy_custom_uid";
        User activeLegacy = new User(uid, "LegacyMixed", "", "Legacy User", "legacy_uid@example.com", "ROLE_USER", true);
        when(userFirestoreRepository.getUserById(uid)).thenReturn(activeLegacy);
        when(userFirestoreRepository.findAllByEmail("legacy_uid@example.com")).thenReturn(List.of(activeLegacy));

        // Unsigned dev-fallback JWT containing only sub (uid), no email claim.
        String payload = java.util.Base64.getUrlEncoder().withoutPadding()
                .encodeToString(("{\"sub\":\"" + uid + "\"}").getBytes(java.nio.charset.StandardCharsets.UTF_8));
        String fakeIdToken = "hdr." + payload + ".sig";

        MvcResult exchangeRes = mockMvc.perform(post("/api/v1/auth/firebase-exchange")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("idToken", fakeIdToken))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.userId", is(uid)))
                .andExpect(jsonPath("$.data.email", is("legacy_uid@example.com")))
                .andExpect(jsonPath("$.data.token", not(emptyOrNullString())))
                .andReturn();

        String jwt = objectMapper.readTree(exchangeRes.getResponse().getContentAsString())
                .path("data").path("token").asText();
        mockMvc.perform(get("/api/v1/knowledge-graph/priority?limit=3")
                        .header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk());

        // Disabled user with same UID must be rejected with 401.
        String disabledUid = "usr_disabled_uid";
        User disabled = new User(disabledUid, "disabled", "", "Disabled", "disabled@example.com", "ROLE_USER", false);
        when(userFirestoreRepository.getUserById(disabledUid)).thenReturn(disabled);
        String disabledPayload = java.util.Base64.getUrlEncoder().withoutPadding()
                .encodeToString(("{\"sub\":\"" + disabledUid + "\"}").getBytes(java.nio.charset.StandardCharsets.UTF_8));
        mockMvc.perform(post("/api/v1/auth/firebase-exchange")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("idToken", "hdr." + disabledPayload + ".sig"))))
                .andExpect(status().isUnauthorized());
    }
}
