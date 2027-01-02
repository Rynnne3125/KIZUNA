package com.kizuna.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kizuna.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Collections;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Same-origin Japanese TTS proxy with two-tier caching (bounded RAM LRU + persistent disk).
 * Provider priority:
 * 1) VOICEVOX Engine (native Japanese female/male voices, audio/wav) when enabled
 * 2) ElevenLabs (audio/mpeg) when ELEVENLABS_API_KEY is configured
 * 3) Google Translate TTS fallback (audio/mpeg)
 */
@RestController
@RequestMapping("/api/v1/tts")
public class TtsProxyController {

    private record CachedAudio(byte[] bytes, String contentType) {}

    private static final Logger logger = LoggerFactory.getLogger(TtsProxyController.class);
    private static final int MAX_TEXT_LENGTH = 120;
    private static final int MAX_CACHE_ENTRIES = 500;
    private static final int MIN_VALID_AUDIO_BYTES = 200;
    private static final Pattern SAFE_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{1,64}$");
    private static final String DEFAULT_VOICEVOX_URL = "http://127.0.0.1:50021";
    private static final int DEFAULT_SPEAKER_FEMALE = 2;  // 四国めたん ノーマル
    private static final int DEFAULT_SPEAKER_MALE = 13;   // 青山龍星 ノーマル
    private static final String DEFAULT_ELEVEN_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";
    private static final String DEFAULT_ELEVEN_MODEL_ID = "eleven_flash_v2_5";
    private static final String DEFAULT_ELEVEN_BASE_URL = "https://api.elevenlabs.io";
    private static final String PROVIDER_HEADER = "X-TTS-Provider";
    private static final String[] DEFAULT_FALLBACK_BASES = {
            "https://translate.googleapis.com",
            "https://translate.google.com"
    };

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final boolean voicevoxEnabled;
    private final String voicevoxBaseUrl;
    private final int voicevoxFemaleSpeakerId;
    private final int voicevoxMaleSpeakerId;
    private final String elevenLabsApiKey;
    private final String elevenLabsVoiceId;
    private final String elevenLabsModelId;
    private final String elevenLabsBaseUrl;
    private final Path diskCacheDir;
    private final String[] fallbackBases;
    private final Semaphore voicevoxConcurrency = new Semaphore(2);
    private final Semaphore elevenLabsConcurrency = new Semaphore(2);
    private final AtomicLong voicevoxCooldownUntilMs = new AtomicLong(0L);
    private final AtomicLong elevenLabsCooldownUntilMs = new AtomicLong(0L);
    private final ConcurrentHashMap<String, long[]> ipRateWindows = new ConcurrentHashMap<>();
    private static final int MAX_ANON_REQ_PER_MIN = 40;
    private static final int MAX_AUTH_REQ_PER_MIN = 120;
    private static final int MAX_TRACKED_IPS = 2000;

    private final Map<String, CachedAudio> audioCache = Collections.synchronizedMap(
            new LinkedHashMap<>(128, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, CachedAudio> eldest) {
                    return size() > MAX_CACHE_ENTRIES;
                }
            }
    );

    @Autowired
    public TtsProxyController(
            ObjectMapper objectMapper,
            @Value("${kizuna.tts.voicevox.enabled:false}") boolean voicevoxEnabled,
            @Value("${kizuna.tts.voicevox.base-url:" + DEFAULT_VOICEVOX_URL + "}") String voicevoxBaseUrl,
            @Value("${kizuna.tts.voicevox.speaker-female:" + DEFAULT_SPEAKER_FEMALE + "}") int voicevoxFemaleSpeakerId,
            @Value("${kizuna.tts.voicevox.speaker-male:" + DEFAULT_SPEAKER_MALE + "}") int voicevoxMaleSpeakerId,
            @Value("${kizuna.tts.elevenlabs.api-key:}") String elevenLabsApiKey,
            @Value("${kizuna.tts.elevenlabs.voice-id:" + DEFAULT_ELEVEN_VOICE_ID + "}") String elevenLabsVoiceId,
            @Value("${kizuna.tts.elevenlabs.model-id:" + DEFAULT_ELEVEN_MODEL_ID + "}") String elevenLabsModelId,
            @Value("${kizuna.tts.elevenlabs.cache-dir:tts-cache}") String cacheDir,
            @Value("${kizuna.tts.elevenlabs.base-url:" + DEFAULT_ELEVEN_BASE_URL + "}") String elevenLabsBaseUrl
    ) {
        this(
                objectMapper,
                voicevoxEnabled,
                voicevoxBaseUrl,
                voicevoxFemaleSpeakerId,
                voicevoxMaleSpeakerId,
                elevenLabsApiKey,
                elevenLabsVoiceId,
                elevenLabsModelId,
                cacheDir,
                elevenLabsBaseUrl,
                DEFAULT_FALLBACK_BASES
        );
    }

    TtsProxyController(
            ObjectMapper objectMapper,
            boolean voicevoxEnabled,
            String voicevoxBaseUrl,
            int voicevoxFemaleSpeakerId,
            int voicevoxMaleSpeakerId,
            String elevenLabsApiKey,
            String elevenLabsVoiceId,
            String elevenLabsModelId,
            String cacheDir,
            String elevenLabsBaseUrl,
            String[] fallbackBases
    ) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(4))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
        this.voicevoxEnabled = voicevoxEnabled;
        this.voicevoxBaseUrl = normalizeBaseUrl(voicevoxBaseUrl, DEFAULT_VOICEVOX_URL);
        this.voicevoxFemaleSpeakerId = sanitizeSpeakerId(voicevoxFemaleSpeakerId, DEFAULT_SPEAKER_FEMALE);
        this.voicevoxMaleSpeakerId = sanitizeSpeakerId(voicevoxMaleSpeakerId, DEFAULT_SPEAKER_MALE);
        this.elevenLabsApiKey = elevenLabsApiKey == null ? "" : elevenLabsApiKey.trim();
        this.elevenLabsVoiceId = sanitizeId(elevenLabsVoiceId, DEFAULT_ELEVEN_VOICE_ID);
        this.elevenLabsModelId = sanitizeId(elevenLabsModelId, DEFAULT_ELEVEN_MODEL_ID);
        this.elevenLabsBaseUrl = normalizeBaseUrl(elevenLabsBaseUrl, DEFAULT_ELEVEN_BASE_URL);
        this.diskCacheDir = resolveCacheDir(cacheDir);
        this.fallbackBases = fallbackBases == null ? DEFAULT_FALLBACK_BASES : fallbackBases;
        initCacheDir();
    }

    @GetMapping("/ja")
    public ResponseEntity<byte[]> speakJapanese(
            @RequestParam("text") String rawText,
            @RequestParam(value = "speaker", required = false, defaultValue = "female") String speakerParam,
            HttpServletRequest request
    ) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean authenticated = auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken);
        return speakJapaneseInternal(rawText, speakerParam, resolveClientIp(request), authenticated);
    }

    ResponseEntity<byte[]> speakJapanese(String rawText, String speakerParam) {
        return speakJapaneseInternal(rawText, speakerParam, "test-local", true);
    }

    ResponseEntity<byte[]> speakJapaneseInternal(String rawText, String speakerParam, String clientIp, boolean authenticated) {
        if (rawText == null || rawText.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        if (isRateLimited(clientIp, authenticated)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body("{\"error\":\"TTS_RATE_LIMITED\"}".getBytes(StandardCharsets.UTF_8));
        }
        String text = rawText.trim();
        if (text.length() > MAX_TEXT_LENGTH) {
            text = text.substring(0, MAX_TEXT_LENGTH);
        }

        // 1. Primary: VOICEVOX native Japanese female/male speaker (free, local CPU + disk cache)
        if (voicevoxEnabled) {
            int speakerId = resolveVoicevoxSpeakerId(speakerParam);
            String vvRamKey = "vv:" + speakerId + ":" + text;
            CachedAudio ramHit = audioCache.get(vvRamKey);
            if (ramHit != null && ramHit.bytes().length > MIN_VALID_AUDIO_BYTES) {
                return audioResponse(ramHit.bytes(), ramHit.contentType(), "voicevox-cache");
            }

            Path cacheFile = voicevoxCacheFile(speakerId, text);
            byte[] diskHit = readDiskCache(cacheFile);
            if (diskHit != null && diskHit.length > MIN_VALID_AUDIO_BYTES) {
                audioCache.put(vvRamKey, new CachedAudio(diskHit, "audio/wav"));
                return audioResponse(diskHit, "audio/wav", "voicevox-cache");
            }

            if (System.currentTimeMillis() >= voicevoxCooldownUntilMs.get()) {
                byte[] wav = fetchFromVoicevox(text, speakerId);
                if (wav != null && wav.length > MIN_VALID_AUDIO_BYTES) {
                    audioCache.put(vvRamKey, new CachedAudio(wav, "audio/wav"));
                    writeDiskCache(cacheFile, wav);
                    return audioResponse(wav, "audio/wav", "voicevox");
                }
            }
        }

        // 2. Secondary: ElevenLabs (only for authenticated users to protect paid quota)
        if (authenticated && isElevenLabsConfigured()) {
            String elevenRamKey = "el:" + elevenLabsVoiceId + ":" + elevenLabsModelId + ":" + text;
            CachedAudio ramHit = audioCache.get(elevenRamKey);
            if (ramHit != null && ramHit.bytes().length > MIN_VALID_AUDIO_BYTES) {
                return audioResponse(ramHit.bytes(), ramHit.contentType(), "elevenlabs-cache");
            }

            Path cacheFile = elevenLabsCacheFile(text);
            byte[] diskHit = readDiskCache(cacheFile);
            if (diskHit != null && diskHit.length > MIN_VALID_AUDIO_BYTES) {
                audioCache.put(elevenRamKey, new CachedAudio(diskHit, "audio/mpeg"));
                return audioResponse(diskHit, "audio/mpeg", "elevenlabs-cache");
            }

            if (System.currentTimeMillis() >= elevenLabsCooldownUntilMs.get()) {
                byte[] synthesized = fetchFromElevenLabs(text);
                if (synthesized != null && synthesized.length > MIN_VALID_AUDIO_BYTES) {
                    audioCache.put(elevenRamKey, new CachedAudio(synthesized, "audio/mpeg"));
                    writeDiskCache(cacheFile, synthesized);
                    return audioResponse(synthesized, "audio/mpeg", "elevenlabs");
                }
            }
        }

        // 3. Last-resort fallback: Google Translate TTS
        String fallbackRamKey = "gt:" + text;
        CachedAudio fallbackCached = audioCache.get(fallbackRamKey);
        if (fallbackCached != null && fallbackCached.bytes().length > MIN_VALID_AUDIO_BYTES) {
            return audioResponse(fallbackCached.bytes(), fallbackCached.contentType(), "google-translate-cache");
        }

        byte[] fallbackAudio = fetchFromGoogleTranslate(text);
        if (fallbackAudio != null && fallbackAudio.length > MIN_VALID_AUDIO_BYTES) {
            audioCache.put(fallbackRamKey, new CachedAudio(fallbackAudio, "audio/mpeg"));
            return audioResponse(fallbackAudio, "audio/mpeg", "google-translate-fallback");
        }

        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .contentType(MediaType.APPLICATION_JSON)
                .body("{\"error\":\"TTS_UNAVAILABLE\"}".getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/status")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getTtsStatus() {
        long now = System.currentTimeMillis();
        long vvCooldownMs = Math.max(0L, voicevoxCooldownUntilMs.get() - now);
        long elCooldownMs = Math.max(0L, elevenLabsCooldownUntilMs.get() - now);
        boolean elConfigured = isElevenLabsConfigured();

        String activeProvider;
        if (voicevoxEnabled && vvCooldownMs == 0L) {
            activeProvider = "voicevox";
        } else if (elConfigured && elCooldownMs == 0L) {
            activeProvider = "elevenlabs";
        } else {
            activeProvider = "google-translate-fallback";
        }

        Map<String, Object> status = new LinkedHashMap<>();
        status.put("provider", activeProvider);
        status.put("voicevoxEnabled", voicevoxEnabled);
        status.put("voicevoxBaseUrl", voicevoxBaseUrl);
        status.put("femaleSpeakerId", voicevoxFemaleSpeakerId);
        status.put("maleSpeakerId", voicevoxMaleSpeakerId);
        status.put("voicevoxCooldownSecondsRemaining", (vvCooldownMs + 999L) / 1000L);
        status.put("elevenlabsConfigured", elConfigured);
        status.put("modelId", elevenLabsModelId);
        status.put("voiceId", elevenLabsVoiceId);
        status.put("cooldownSecondsRemaining", (elCooldownMs + 999L) / 1000L);
        status.put("memoryCacheEntries", audioCache.size());
        status.put("diskCacheFiles", countDiskCacheFiles());
        return ResponseEntity.ok(ApiResponse.success("TTS status", status));
    }

    private String resolveClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        String fwd = request.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        return request.getRemoteAddr() == null ? "unknown" : request.getRemoteAddr();
    }

    private boolean isRateLimited(String clientIp, boolean authenticated) {
        long now = System.currentTimeMillis();
        if (ipRateWindows.size() > MAX_TRACKED_IPS) {
            ipRateWindows.entrySet().removeIf(e -> now - e.getValue()[0] > 60_000L);
        }
        int limit = authenticated ? MAX_AUTH_REQ_PER_MIN : MAX_ANON_REQ_PER_MIN;
        long[] state = ipRateWindows.compute(clientIp == null ? "unknown" : clientIp, (k, existing) -> {
            if (existing == null || now - existing[0] >= 60_000L) {
                return new long[]{now, 1L};
            }
            existing[1] += 1L;
            return existing;
        });
        return state[1] > limit;
    }

    private int resolveVoicevoxSpeakerId(String speakerParam) {
        if (speakerParam == null || speakerParam.isBlank()) {
            return voicevoxFemaleSpeakerId;
        }
        String norm = speakerParam.trim().toLowerCase(Locale.ROOT);
        if ("male".equals(norm) || "nam".equals(norm) || "2".equals(norm)) {
            return voicevoxMaleSpeakerId;
        }
        return voicevoxFemaleSpeakerId;
    }

    private byte[] fetchFromVoicevox(String text, int speakerId) {
        boolean acquired = false;
        try {
            acquired = voicevoxConcurrency.tryAcquire(3, TimeUnit.SECONDS);
            if (!acquired) {
                logger.debug("VOICEVOX concurrency limit reached; falling back temporarily");
                return null;
            }

            String encodedText = URLEncoder.encode(text, StandardCharsets.UTF_8);
            URI queryUri = URI.create(voicevoxBaseUrl + "/audio_query?text=" + encodedText + "&speaker=" + speakerId);
            HttpRequest queryReq = HttpRequest.newBuilder(queryUri)
                    .timeout(Duration.ofSeconds(10))
                    .header(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                    .POST(HttpRequest.BodyPublishers.noBody())
                    .build();

            HttpResponse<byte[]> queryRes = httpClient.send(queryReq, HttpResponse.BodyHandlers.ofByteArray());
            if (queryRes.statusCode() != 200 || queryRes.body() == null || queryRes.body().length == 0) {
                voicevoxCooldownUntilMs.set(System.currentTimeMillis() + Duration.ofSeconds(20).toMillis());
                logger.warn("VOICEVOX audio_query returned HTTP {}; cooling down for 20s", queryRes.statusCode());
                return null;
            }

            URI synthUri = URI.create(voicevoxBaseUrl + "/synthesis?speaker=" + speakerId);
            HttpRequest synthReq = HttpRequest.newBuilder(synthUri)
                    .timeout(Duration.ofSeconds(25))
                    .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                    .header(HttpHeaders.ACCEPT, "audio/wav")
                    .POST(HttpRequest.BodyPublishers.ofByteArray(queryRes.body()))
                    .build();

            HttpResponse<byte[]> synthRes = httpClient.send(synthReq, HttpResponse.BodyHandlers.ofByteArray());
            if (synthRes.statusCode() == 200 && synthRes.body() != null && synthRes.body().length > MIN_VALID_AUDIO_BYTES) {
                return synthRes.body();
            }
            voicevoxCooldownUntilMs.set(System.currentTimeMillis() + Duration.ofSeconds(20).toMillis());
            logger.warn("VOICEVOX synthesis returned HTTP {}; cooling down for 20s", synthRes.statusCode());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            voicevoxCooldownUntilMs.set(System.currentTimeMillis() + Duration.ofSeconds(20).toMillis());
            logger.warn("VOICEVOX TTS request failed ({}): {}", e.getClass().getSimpleName(), e.getMessage());
        } finally {
            if (acquired) {
                voicevoxConcurrency.release();
            }
        }
        return null;
    }

    private boolean isElevenLabsConfigured() {
        return !elevenLabsApiKey.isBlank();
    }

    private byte[] fetchFromElevenLabs(String text) {
        boolean acquired = false;
        try {
            acquired = elevenLabsConcurrency.tryAcquire(2, TimeUnit.SECONDS);
            if (!acquired) {
                logger.debug("ElevenLabs concurrency limit reached; falling back temporarily");
                return null;
            }

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("text", text);
            payload.put("model_id", elevenLabsModelId);
            if (!"eleven_multilingual_v2".equals(elevenLabsModelId)) {
                payload.put("language_code", "ja");
            }
            Map<String, Object> voiceSettings = new LinkedHashMap<>();
            voiceSettings.put("stability", 0.55);
            voiceSettings.put("similarity_boost", 0.75);
            payload.put("voice_settings", voiceSettings);

            byte[] bodyBytes = objectMapper.writeValueAsBytes(payload);
            URI uri = URI.create(elevenLabsBaseUrl + "/v1/text-to-speech/" + elevenLabsVoiceId);

            HttpRequest req = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(7))
                    .header("xi-api-key", elevenLabsApiKey)
                    .header(HttpHeaders.ACCEPT, "audio/mpeg")
                    .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(bodyBytes))
                    .build();

            HttpResponse<byte[]> res = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            int code = res.statusCode();
            if (code == 200 && res.body() != null && res.body().length > MIN_VALID_AUDIO_BYTES) {
                return res.body();
            }
            if (code == 401 || code == 402) {
                elevenLabsCooldownUntilMs.set(System.currentTimeMillis() + Duration.ofMinutes(5).toMillis());
                logger.warn("ElevenLabs TTS returned HTTP {}; cooling down for 5 minutes and falling back", code);
            } else if (code == 429) {
                elevenLabsCooldownUntilMs.set(System.currentTimeMillis() + Duration.ofSeconds(30).toMillis());
                logger.warn("ElevenLabs TTS rate-limited (HTTP 429); cooling down for 30 seconds");
            } else {
                elevenLabsCooldownUntilMs.set(System.currentTimeMillis() + Duration.ofSeconds(15).toMillis());
                logger.warn("ElevenLabs TTS returned HTTP {}; cooling down for 15 seconds", code);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            elevenLabsCooldownUntilMs.set(System.currentTimeMillis() + Duration.ofSeconds(15).toMillis());
            logger.warn("ElevenLabs TTS request failed ({}): {}", e.getClass().getSimpleName(), e.getMessage());
        } finally {
            if (acquired) {
                elevenLabsConcurrency.release();
            }
        }
        return null;
    }

    private byte[] fetchFromGoogleTranslate(String text) {
        String encoded = URLEncoder.encode(text, StandardCharsets.UTF_8);
        for (String base : fallbackBases) {
            if (base == null || base.isBlank()) {
                continue;
            }
            String cleanBase = base.endsWith("/") ? base.substring(0, base.length() - 1) : base;
            String url = cleanBase + "/translate_tts?ie=UTF-8&client=gtx&tl=ja&q=" + encoded;
            try {
                HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                        .timeout(Duration.ofSeconds(5))
                        .header("User-Agent", "Mozilla/5.0")
                        .GET()
                        .build();
                HttpResponse<byte[]> res = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
                if (res.statusCode() == 200 && res.body() != null && res.body().length > MIN_VALID_AUDIO_BYTES) {
                    return res.body();
                }
                logger.debug("Fallback TTS upstream {} returned HTTP {}", cleanBase, res.statusCode());
            } catch (Exception e) {
                logger.debug("Fallback TTS upstream {} failed ({}): {}", cleanBase, e.getClass().getSimpleName(), e.getMessage());
            }
        }
        return null;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void warmupVoicevoxAsync() {
        if (!voicevoxEnabled) {
            return;
        }
        Thread warmupThread = new Thread(() -> {
            int[] speakers = (voicevoxFemaleSpeakerId == voicevoxMaleSpeakerId)
                    ? new int[]{voicevoxFemaleSpeakerId}
                    : new int[]{voicevoxFemaleSpeakerId, voicevoxMaleSpeakerId};
            String probeText = "あ";
            for (int speakerId : speakers) {
                try {
                    long startedMs = System.currentTimeMillis();
                    byte[] wav = fetchFromVoicevox(probeText, speakerId);
                    if (wav == null || wav.length <= MIN_VALID_AUDIO_BYTES) {
                        // Retry once gently in case the VOICEVOX container is still finishing startup
                        Thread.sleep(8000L);
                        voicevoxCooldownUntilMs.set(0L);
                        wav = fetchFromVoicevox(probeText, speakerId);
                    }
                    if (wav != null && wav.length > MIN_VALID_AUDIO_BYTES) {
                        audioCache.put("vv:" + speakerId + ":" + probeText, new CachedAudio(wav, "audio/wav"));
                        writeDiskCache(voicevoxCacheFile(speakerId, probeText), wav);
                        logger.info("VOICEVOX warm-up ready for speaker={} in {} ms", speakerId, System.currentTimeMillis() - startedMs);
                    } else {
                        logger.warn("VOICEVOX warm-up skipped for speaker={} (engine unreachable)", speakerId);
                    }
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    return;
                } catch (Exception e) {
                    logger.warn("VOICEVOX warm-up error for speaker={}: {}", speakerId, e.getMessage());
                }
            }
        }, "voicevox-warmup");
        warmupThread.setDaemon(true);
        warmupThread.start();
    }

    private ResponseEntity<byte[]> audioResponse(byte[] bytes, String contentType, String providerHeader) {
        CacheControl cacheControl = (providerHeader != null && providerHeader.startsWith("google-translate"))
                ? CacheControl.noStore()
                : CacheControl.maxAge(Duration.ofHours(24)).cachePublic();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_TYPE, contentType)
                .header(PROVIDER_HEADER, providerHeader)
                .cacheControl(cacheControl)
                .body(bytes);
    }

    private int sanitizeSpeakerId(int raw, int fallback) {
        return (raw >= 0 && raw <= 999) ? raw : fallback;
    }

    private String sanitizeId(String raw, String fallback) {
        if (raw == null) {
            return fallback;
        }
        String trimmed = raw.trim();
        return SAFE_ID_PATTERN.matcher(trimmed).matches() ? trimmed : fallback;
    }

    private String normalizeBaseUrl(String raw, String fallback) {
        String value = (raw == null || raw.isBlank()) ? fallback : raw.trim();
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }

    private Path resolveCacheDir(String rawDir) {
        if (rawDir == null || rawDir.isBlank()) {
            return null;
        }
        return Path.of(rawDir.trim()).toAbsolutePath().normalize();
    }

    private void initCacheDir() {
        if (diskCacheDir == null) {
            return;
        }
        try {
            Files.createDirectories(diskCacheDir);
        } catch (IOException e) {
            logger.warn("Could not initialize TTS disk cache directory {}: {}", diskCacheDir, e.getMessage());
        }
    }

    private Path voicevoxCacheFile(int speakerId, String text) {
        if (diskCacheDir == null) {
            return null;
        }
        String hash = sha256Hex("vv|" + speakerId + "|" + text);
        return diskCacheDir.resolve("vv_" + speakerId + "_" + hash + ".wav").normalize();
    }

    private Path elevenLabsCacheFile(String text) {
        if (diskCacheDir == null) {
            return null;
        }
        String hash = sha256Hex(elevenLabsVoiceId + "|" + elevenLabsModelId + "|" + text);
        return diskCacheDir.resolve("el_" + elevenLabsVoiceId + "_" + elevenLabsModelId + "_" + hash + ".mp3").normalize();
    }

    private byte[] readDiskCache(Path file) {
        if (file == null || !Files.isRegularFile(file)) {
            return null;
        }
        try {
            return Files.readAllBytes(file);
        } catch (IOException e) {
            logger.debug("Failed reading TTS cache file {}: {}", file.getFileName(), e.getMessage());
            return null;
        }
    }

    private void writeDiskCache(Path file, byte[] bytes) {
        if (file == null || bytes == null || bytes.length <= MIN_VALID_AUDIO_BYTES) {
            return;
        }
        try {
            Files.createDirectories(file.getParent());
            Path tmp = file.resolveSibling(file.getFileName().toString() + ".tmp");
            Files.write(tmp, bytes);
            try {
                Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            logger.debug("Failed writing TTS cache file {}: {}", file.getFileName(), e.getMessage());
        }
    }

    private long countDiskCacheFiles() {
        if (diskCacheDir == null || !Files.isDirectory(diskCacheDir)) {
            return 0L;
        }
        try (Stream<Path> stream = Files.list(diskCacheDir)) {
            return stream.filter(p -> {
                String name = p.toString();
                return name.endsWith(".mp3") || name.endsWith(".wav");
            }).count();
        } catch (IOException e) {
            return 0L;
        }
    }

    private String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest).substring(0, 24);
        } catch (Exception e) {
            return Integer.toHexString(input.hashCode());
        }
    }
}
