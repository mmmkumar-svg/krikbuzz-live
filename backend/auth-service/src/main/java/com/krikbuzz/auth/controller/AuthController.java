package com.krikbuzz.auth.controller;

import com.krikbuzz.auth.dto.AuthResponse;
import com.krikbuzz.auth.dto.LoginRequest;
import com.krikbuzz.auth.dto.PasswordResetDtos.ForgotPasswordRequest;
import com.krikbuzz.auth.dto.PasswordResetDtos.ResetPasswordRequest;
import com.krikbuzz.auth.dto.SignupRequest;
import com.krikbuzz.auth.service.AuthService;
import com.krikbuzz.common.model.UserProfile;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * REST endpoints for authentication: signup, login, current user, and health.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "ok",
                "service", "auth-service",
                "timestamp", System.currentTimeMillis()
        );
    }

    @PostMapping("/signup")
    public ResponseEntity<AuthResponse> signup(@Valid @RequestBody SignupRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.signup(req));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
        return ResponseEntity.ok(authService.login(req));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        UserProfile user = authService.getCurrentUser(authHeader);
        return ResponseEntity.ok(Map.of("user", user));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Map<String, Object>> forgotPassword(@Valid @RequestBody ForgotPasswordRequest req) {
        String token = authService.createPasswordResetToken(req.email());
        return ResponseEntity.ok(Map.of(
                "message", "If that email exists, a 15-minute reset code has been generated.",
                "devResetCode", token != null ? token : ""
        ));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Map<String, Object>> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        authService.resetPassword(req.email(), req.resetToken(), req.newPassword());
        return ResponseEntity.ok(Map.of("message", "Password updated successfully. You can now log in."));
    }
}
