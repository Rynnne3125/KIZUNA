package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.dto.request.PracticeSessionCreateRequest;
import com.kizuna.model.PracticeSessionEntry;
import com.kizuna.repository.PracticeSessionRepository;
import com.kizuna.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Learner endpoints for persisting and viewing lightweight practice sessions
 * (Listening, Speaking, Vocab Writing, Kanji Writing, and Quest 4 Roleplay).
 * Ownership is always derived from the authenticated JWT principal.
 */
@RestController
@RequestMapping("/api/v1/user/practice-sessions")
public class PracticeSessionController {

    private final PracticeSessionRepository repository;

    public PracticeSessionController(PracticeSessionRepository repository) {
        this.repository = repository;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<PracticeSessionEntry>> saveSession(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PracticeSessionCreateRequest req) {
        PracticeSessionEntry entry = new PracticeSessionEntry();
        entry.setUserId(principal.getId());
        entry.setUsername(principal.getUsername());
        entry.setSkill(req.getSkill().trim().toUpperCase());
        entry.setLevel(req.getLevel());
        entry.setRefId(req.getRefId());
        entry.setTitle(req.getTitle().trim());
        entry.setScorePercent(req.getScorePercent());
        entry.setTotalItems(req.getTotalItems());
        entry.setCorrectItems(req.getCorrectItems());
        entry.setWeakItems(req.getWeakItems());
        entry.setNotes(req.getNotes());
        entry.setTurns(req.getTurns());
        entry.setCoachMode(req.getCoachMode());
        entry.setDurationSeconds(req.getDurationSeconds());

        PracticeSessionEntry saved = repository.save(entry);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Đã lưu kết quả buổi luyện tập", saved));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<List<PracticeSessionEntry>>> listMySessions(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "50") int limit) {
        List<PracticeSessionEntry> list = repository.findByUserId(principal.getId(), limit);
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch sử luyện tập thành công", list));
    }
}
