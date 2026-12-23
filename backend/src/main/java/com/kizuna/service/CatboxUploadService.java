package com.kizuna.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Locale;
import java.util.Set;

/**
 * Proxies admin-uploaded JLPT listening audio files (.mp3 / .m4a / .ogg / .wav)
 * to Catbox.moe (https://catbox.moe/user/api.php) to avoid browser CORS blocks.
 */
@Service
public class CatboxUploadService {

    private static final Logger logger = LoggerFactory.getLogger(CatboxUploadService.class);
    private static final long MAX_AUDIO_BYTES = 50L * 1024 * 1024; // 50 MB
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(".mp3", ".m4a", ".wav", ".ogg", ".aac");

    private final String uploadEndpoint;
    private final RestTemplate restTemplate;

    public CatboxUploadService(
            @Value("${kizuna.catbox.upload-url:https://catbox.moe/user/api.php}") String uploadEndpoint) {
        this.uploadEndpoint = uploadEndpoint;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(15_000);
        factory.setReadTimeout(60_000);
        this.restTemplate = new RestTemplate(factory);
    }

    public String uploadAudio(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng chọn file âm thanh (.mp3) trước khi tải lên.");
        }
        if (file.getSize() > MAX_AUDIO_BYTES) {
            throw new IllegalArgumentException("Dung lượng file âm thanh vượt quá giới hạn 50MB.");
        }

        String originalName = file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank()
                ? file.getOriginalFilename().trim()
                : "jlpt_audio.mp3";
        String lower = originalName.toLowerCase(Locale.ROOT);
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT) : "";

        boolean validExt = ALLOWED_EXTENSIONS.stream().anyMatch(lower::endsWith);
        boolean validMime = contentType.startsWith("audio/") || contentType.equals("application/octet-stream");
        if (!validExt && !validMime) {
            throw new IllegalArgumentException("Chỉ hỗ trợ tải lên file âm thanh (.mp3, .m4a, .wav, .ogg).");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new IllegalStateException("Không thể đọc nội dung file âm thanh tải lên.", e);
        }

        ByteArrayResource fileResource = new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return originalName;
            }
        };

        HttpHeaders partHeaders = new HttpHeaders();
        partHeaders.setContentType(MediaType.parseMediaType(
                contentType.startsWith("audio/") ? contentType : "audio/mpeg"
        ));
        HttpEntity<ByteArrayResource> fileEntity = new HttpEntity<>(fileResource, partHeaders);

        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        form.add("reqtype", "fileupload");
        form.add("fileToUpload", fileEntity);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        headers.set("User-Agent", "KIZUNA-JLPT-Admin/1.0");

        HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(form, headers);
        ResponseEntity<String> response;
        try {
            response = restTemplate.exchange(uploadEndpoint, HttpMethod.POST, requestEntity, String.class);
        } catch (Exception e) {
            logger.warn("Audio storage upstream upload request failed: {}", e.getMessage());
            throw new IllegalStateException("Không thể kết nối máy chủ lưu trữ âm thanh lúc này: " + e.getMessage(), e);
        }

        String body = response.getBody() != null ? response.getBody().trim() : "";
        if (!response.getStatusCode().is2xxSuccessful() || !body.startsWith("https://")) {
            throw new IllegalStateException("Máy chủ lưu trữ âm thanh trả về lỗi khi tải file: " + (body.isEmpty() ? response.getStatusCode() : body));
        }

        logger.info("Uploaded JLPT audio '{}' ({} bytes) -> {}", originalName, bytes.length, body);
        return body;
    }
}
