package com.kizuna.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.common.ApiResponse;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class TtsProxyControllerTest {

    @TempDir
    Path tempDir;

    private HttpServer mockServer;
    private String mockBaseUrl;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final AtomicInteger voicevoxQueryCalls = new AtomicInteger();
    private final AtomicInteger voicevoxSynthCalls = new AtomicInteger();
    private final AtomicInteger voicevoxStatus = new AtomicInteger(200);
    private final AtomicReference<String> lastVoicevoxSynthQuery = new AtomicReference<>("");
    private final AtomicInteger elevenCalls = new AtomicInteger();
    private final AtomicInteger fallbackCalls = new AtomicInteger();
    private final AtomicInteger elevenStatus = new AtomicInteger(200);
    private final AtomicReference<String> lastElevenBody = new AtomicReference<>("");
    private final AtomicReference<String> lastElevenPath = new AtomicReference<>("");

    private byte[] fakeAudio(byte fill) {
        byte[] bytes = new byte[512];
        Arrays.fill(bytes, fill);
        return bytes;
    }

    @BeforeEach
    void setUp() throws IOException {
        voicevoxQueryCalls.set(0);
        voicevoxSynthCalls.set(0);
        voicevoxStatus.set(200);
        lastVoicevoxSynthQuery.set("");
        elevenCalls.set(0);
        fallbackCalls.set(0);
        elevenStatus.set(200);
        lastElevenBody.set("");
        lastElevenPath.set("");

        mockServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        mockServer.createContext("/audio_query", exchange -> {
            voicevoxQueryCalls.incrementAndGet();
            int code = voicevoxStatus.get();
            byte[] resp = code == 200 ? "{\"accent_phrases\":[]}".getBytes(StandardCharsets.UTF_8) : "err".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(code, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        mockServer.createContext("/synthesis", exchange -> {
            voicevoxSynthCalls.incrementAndGet();
            lastVoicevoxSynthQuery.set(exchange.getRequestURI().getQuery());
            byte[] resp = fakeAudio((byte) 0x57);
            exchange.getResponseHeaders().add("Content-Type", "audio/wav");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        mockServer.createContext("/v1/text-to-speech/", exchange -> {
            elevenCalls.incrementAndGet();
            lastElevenPath.set(exchange.getRequestURI().getPath());
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            lastElevenBody.set(body);
            int code = elevenStatus.get();
            byte[] resp = code == 200 ? fakeAudio((byte) 0x41) : "{\"detail\":\"error\"}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", code == 200 ? "audio/mpeg" : "application/json");
            exchange.sendResponseHeaders(code, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        mockServer.createContext("/translate_tts", exchange -> {
            fallbackCalls.incrementAndGet();
            byte[] resp = fakeAudio((byte) 0x42);
            exchange.getResponseHeaders().add("Content-Type", "audio/mpeg");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        mockServer.start();
        mockBaseUrl = "http://127.0.0.1:" + mockServer.getAddress().getPort();
    }

    @AfterEach
    void tearDown() {
        if (mockServer != null) {
            mockServer.stop(0);
        }
    }

    @Test
    void rejectsBlankTextWithBadRequest() {
        TtsProxyController controller = new TtsProxyController(
                objectMapper, true, mockBaseUrl, 2, 13,
                "test-secret-key", "EXAVITQu4vr4xnSDxMaL",
                "eleven_flash_v2_5", tempDir.toString(), mockBaseUrl, new String[]{mockBaseUrl}
        );
        ResponseEntity<byte[]> resp = controller.speakJapanese("   ", "female");
        assertEquals(HttpStatus.BAD_REQUEST, resp.getStatusCode());
        assertEquals(0, voicevoxQueryCalls.get());
        assertEquals(0, elevenCalls.get());
    }

    @Test
    void synthesizesViaVoicevoxForFemaleAndMaleAndCachesWavOnDisk() {
        TtsProxyController first = new TtsProxyController(
                objectMapper, true, mockBaseUrl, 2, 13,
                "", "EXAVITQu4vr4xnSDxMaL",
                "eleven_flash_v2_5", tempDir.toString(), mockBaseUrl, new String[]{mockBaseUrl}
        );

        ResponseEntity<byte[]> f1 = first.speakJapanese("おはよう", "female");
        assertEquals(HttpStatus.OK, f1.getStatusCode());
        assertEquals("voicevox", f1.getHeaders().getFirst("X-TTS-Provider"));
        assertEquals("audio/wav", f1.getHeaders().getFirst("Content-Type"));
        assertEquals("speaker=2", lastVoicevoxSynthQuery.get());

        ResponseEntity<byte[]> m1 = first.speakJapanese("おはよう", "male");
        assertEquals(HttpStatus.OK, m1.getStatusCode());
        assertEquals("voicevox", m1.getHeaders().getFirst("X-TTS-Provider"));
        assertEquals("speaker=13", lastVoicevoxSynthQuery.get());
        assertEquals(2, voicevoxSynthCalls.get());

        // Simulated restart reads WAV straight from disk cache without re-synthesizing
        TtsProxyController restarted = new TtsProxyController(
                objectMapper, true, mockBaseUrl, 2, 13,
                "", "EXAVITQu4vr4xnSDxMaL",
                "eleven_flash_v2_5", tempDir.toString(), mockBaseUrl, new String[]{mockBaseUrl}
        );
        ResponseEntity<byte[]> f2 = restarted.speakJapanese("おはよう", "female");
        assertEquals("voicevox-cache", f2.getHeaders().getFirst("X-TTS-Provider"));
        assertEquals("audio/wav", f2.getHeaders().getFirst("Content-Type"));
        assertArrayEquals(f1.getBody(), f2.getBody());
        assertEquals(2, voicevoxSynthCalls.get());
    }

    @Test
    void fallsBackToElevenLabsWhenVoicevoxUnavailableAndReusesMp3DiskCache() {
        voicevoxStatus.set(503);
        TtsProxyController controller = new TtsProxyController(
                objectMapper, true, mockBaseUrl, 2, 13,
                "test-secret-key", "EXAVITQu4vr4xnSDxMaL",
                "eleven_flash_v2_5", tempDir.toString(), mockBaseUrl, new String[]{mockBaseUrl}
        );

        ResponseEntity<byte[]> r1 = controller.speakJapanese("こんにちは", "female");
        assertEquals(HttpStatus.OK, r1.getStatusCode());
        assertEquals("elevenlabs", r1.getHeaders().getFirst("X-TTS-Provider"));
        assertEquals("audio/mpeg", r1.getHeaders().getFirst("Content-Type"));
        assertEquals(1, voicevoxQueryCalls.get());
        assertEquals(1, elevenCalls.get());

        // During VOICEVOX cooldown, second distinct word skips VOICEVOX straight to ElevenLabs
        ResponseEntity<byte[]> r2 = controller.speakJapanese("ありがとう", "male");
        assertEquals("elevenlabs", r2.getHeaders().getFirst("X-TTS-Provider"));
        assertEquals(1, voicevoxQueryCalls.get());
        assertEquals(2, elevenCalls.get());

        // Cached ElevenLabs entry stays intact across restart
        TtsProxyController restarted = new TtsProxyController(
                objectMapper, false, mockBaseUrl, 2, 13,
                "test-secret-key", "EXAVITQu4vr4xnSDxMaL",
                "eleven_flash_v2_5", tempDir.toString(), mockBaseUrl, new String[]{mockBaseUrl}
        );
        ResponseEntity<byte[]> r3 = restarted.speakJapanese("こんにちは", "female");
        assertEquals("elevenlabs-cache", r3.getHeaders().getFirst("X-TTS-Provider"));
        assertEquals(2, elevenCalls.get());
    }

    @Test
    void fallsBackToGoogleAndAppliesCooldownWhenElevenLabsReturns402() {
        elevenStatus.set(402);
        TtsProxyController controller = new TtsProxyController(
                objectMapper, false, mockBaseUrl, 2, 13,
                "test-secret-key", "EXAVITQu4vr4xnSDxMaL",
                "eleven_flash_v2_5", tempDir.toString(), mockBaseUrl, new String[]{mockBaseUrl}
        );

        ResponseEntity<byte[]> r1 = controller.speakJapanese("雨", "female");
        assertEquals(HttpStatus.OK, r1.getStatusCode());
        assertEquals("google-translate-fallback", r1.getHeaders().getFirst("X-TTS-Provider"));
        assertEquals(1, elevenCalls.get());
        assertEquals(1, fallbackCalls.get());

        ResponseEntity<byte[]> r2 = controller.speakJapanese("橋", "female");
        assertEquals("google-translate-fallback", r2.getHeaders().getFirst("X-TTS-Provider"));
        assertEquals(1, elevenCalls.get());
        assertEquals(2, fallbackCalls.get());

        ResponseEntity<ApiResponse<Map<String, Object>>> status = controller.getTtsStatus();
        assertEquals(HttpStatus.OK, status.getStatusCode());
        assertEquals("google-translate-fallback", status.getBody().getData().get("provider"));
        assertTrue(((Long) status.getBody().getData().get("cooldownSecondsRemaining")) > 0L);
    }

    @Test
    void sanitizesInvalidVoiceIdAndNeverExposesApiKeyInStatus() {
        String fakeKey = "sk_super_secret_should_never_leak";
        TtsProxyController controller = new TtsProxyController(
                objectMapper, false, mockBaseUrl, 2, 13,
                fakeKey, "../../etc/passwd",
                "eleven_multilingual_v2", tempDir.toString(), mockBaseUrl, new String[]{mockBaseUrl}
        );

        controller.speakJapanese("水", "female");
        assertEquals("/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL", lastElevenPath.get());
        assertFalse(lastElevenBody.get().contains("language_code"));

        Map<String, Object> statusData = controller.getTtsStatus().getBody().getData();
        assertEquals(true, statusData.get("elevenlabsConfigured"));
        assertEquals("elevenlabs", statusData.get("provider"));
        assertFalse(statusData.toString().contains(fakeKey));
    }

    @Test
    void anonymousCallerSkipsPaidElevenLabsAndHitsIpRateLimit() {
        TtsProxyController controller = new TtsProxyController(
                objectMapper, false, mockBaseUrl, 2, 13,
                "test-secret-key", "EXAVITQu4vr4xnSDxMaL",
                "eleven_flash_v2_5", tempDir.toString(), mockBaseUrl, new String[]{mockBaseUrl}
        );

        ResponseEntity<byte[]> r1 = controller.speakJapaneseInternal("さくら", "female", "203.0.113.10", false);
        assertEquals(HttpStatus.OK, r1.getStatusCode());
        assertEquals("google-translate-fallback", r1.getHeaders().getFirst("X-TTS-Provider"));
        assertEquals(0, elevenCalls.get(), "Anonymous caller must not consume paid ElevenLabs credits");

        ResponseEntity<byte[]> last = r1;
        for (int i = 0; i < 40; i++) {
            last = controller.speakJapaneseInternal("さくら", "female", "203.0.113.10", false);
        }
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, last.getStatusCode());
    }
}
