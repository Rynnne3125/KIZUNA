package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.dto.request.LoginRequest;
import com.kizuna.dto.request.RegisterRequest;
import com.kizuna.dto.response.LoginResponse;
import com.kizuna.dto.response.UserResponse;
import com.kizuna.repository.SystemSettingsRepository;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Authentication endpoints for username/email login, registration, email existence check, Firebase ID token exchange, and JWT profile lookup.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final UserService userService;
    private final SystemSettingsRepository systemSettingsRepository;

    public AuthController(UserService userService, SystemSettingsRepository systemSettingsRepository) {
        this.userService = userService;
        this.systemSettingsRepository = systemSettingsRepository;
    }

    /**
     * Check whether an email is already registered and whether new registrations are currently enabled.
     */
    @GetMapping("/check-email")
    public ResponseEntity<ApiResponse<Map<String, Object>>> checkEmail(@RequestParam String email) {
        String clean = email == null ? "" : email.trim().toLowerCase();
        boolean exists = userService.isEmailRegistered(clean);
        boolean allowNewRegistrations = systemSettingsRepository == null
                || systemSettingsRepository.getSettings().isAllowNewRegistrations();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("email", clean);
        result.put("exists", exists);
        result.put("allowNewRegistrations", allowNewRegistrations);
        return ResponseEntity.ok(ApiResponse.success("Email check completed", result));
    }

    /**
     * Return minimal auth method flags (no PII) so the UI can route Google-only emails directly to Google Sign-In.
     */
    @PostMapping("/provider-hint")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getProviderHint(@RequestBody Map<String, String> body) {
        Map<String, Object> hint = userService.getEmailAuthHint(body.get("email"));
        return ResponseEntity.ok(ApiResponse.success("Provider hint fetched", hint));
    }

    /**
     * Register a new standard learner account (ROLE_USER) with full-name, email uniqueness, and password checks.
     */
    @PostMapping("/register")
    public ResponseEntity<ApiResponse<LoginResponse>> register(@Valid @RequestBody RegisterRequest registerRequest) {
        LoginResponse response = userService.register(registerRequest);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Đăng ký tài khoản thành công", response));
    }

    /**
     * Authenticate a user with username or email and return a signed JWT bearer token.
     */
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(@Valid @RequestBody LoginRequest loginRequest) {
        LoginResponse response = userService.login(loginRequest);
        return ResponseEntity.ok(ApiResponse.success("Login successful", response));
    }

    /**
     * Exchange a Firebase client ID token for a backend KIZUNA JWT session.
     */
    @PostMapping("/firebase-exchange")
    public ResponseEntity<ApiResponse<LoginResponse>> exchangeFirebaseToken(@RequestBody Map<String, String> body) {
        String idToken = body.get("idToken");
        LoginResponse response = userService.exchangeFirebaseIdToken(idToken);
        return ResponseEntity.ok(ApiResponse.success("Firebase session exchanged for JWT", response));
    }

    /**
     * Return the currently authenticated principal's profile summary.
     */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserResponse>> getCurrentUser(
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(ApiResponse.error("Unauthorized"));
        }
        UserResponse response = userService.getCurrentUser(principal.getUsername());
        return ResponseEntity.ok(ApiResponse.success("User profile fetched successfully", response));
    }
}
