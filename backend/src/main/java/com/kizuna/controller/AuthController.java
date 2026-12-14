package com.kizuna.controller;

import com.kizuna.common.ApiResponse;
import com.kizuna.dto.request.LoginRequest;
import com.kizuna.dto.response.LoginResponse;
import com.kizuna.dto.response.UserResponse;
import com.kizuna.security.UserPrincipal;
import com.kizuna.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Authentication endpoints for username/email login, Firebase ID token exchange, and JWT profile lookup.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final UserService userService;

    public AuthController(UserService userService) {
        this.userService = userService;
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
