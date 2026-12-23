package com.kizuna.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.dto.request.AiSenseiEvaluateRequest;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.ConnectException;
import java.net.http.HttpResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class AiSenseiFallbackTest {
    @Test
    void unreachableQwenTriesGeminiThenUsesWhitelistIfGeminiFails() throws Exception {
        ObjectMapper json = new ObjectMapper();
        AiRuntimeService service = spy(new AiRuntimeService(json, null, "test-key", "gemini-3.5-flash-lite", 10));
        ReflectionTestUtils.setField(service, "senseiQwenEnabled", true);
        doThrow(new ConnectException("Ollama stopped")).when(service).sendQwenSensei(anyString(), anyMap());

        @SuppressWarnings("unchecked")
        HttpResponse<String> gemini = mock(HttpResponse.class);
        when(gemini.statusCode()).thenReturn(200, 503);
        when(gemini.body()).thenReturn("""
                {"candidates":[{"content":{"parts":[{"text":"{\\"score\\":8,\\"passed\\":true}"}]}}]}
                """);
        doReturn(gemini).when(service).sendGeminiGenerateContent(anyMap());

        var request = new AiSenseiEvaluateRequest();
        request.setMilestoneId("ms_minna_b01");
        request.setStudentInput("はじめまして。");

        assertEquals(AiSenseiEvaluateRequest.Provider.QWEN, request.getProvider());
        assertEquals("GEMINI_LIVE", service.evaluateSenseiSentence(request, null).get("source"));
        assertEquals("WHITELIST_FALLBACK", service.evaluateSenseiSentence(request, null).get("source"));
        request.setProvider(null);
        assertEquals("WHITELIST_FALLBACK", service.evaluateSenseiSentence(request, null).get("source"));
        var order = inOrder(service);
        order.verify(service).sendQwenSensei(anyString(), anyMap());
        order.verify(service).sendGeminiGenerateContent(anyMap());
    }
}
