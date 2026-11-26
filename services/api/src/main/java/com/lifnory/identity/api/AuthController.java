package com.lifnory.identity.api;

import com.lifnory.identity.application.AuthService;
import com.lifnory.identity.application.SecurityRecoveryService;
import com.lifnory.identity.dto.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * REST Controller for public authentication, 2FA login challenge, and SMTP/Recovery Key resets.
 * Base route: /api/v1/auth
 */
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final SecurityRecoveryService securityRecoveryService;

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        LoginResponse response = authService.login(
                request,
                resolveClientIp(httpRequest),
                httpRequest.getHeader("User-Agent")
        );
        return ResponseEntity.ok(response);
    }

    @PostMapping("/login/verify-2fa")
    public ResponseEntity<LoginResponse> verifyTwoFactorLogin(
            @Valid @RequestBody VerifyTwoFactorLoginRequest request,
            HttpServletRequest httpRequest
    ) {
        LoginResponse response = authService.completeTwoFactorLogin(
                request,
                resolveClientIp(httpRequest),
                httpRequest.getHeader("User-Agent")
        );
        return ResponseEntity.ok(response);
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<MessageResponse> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        securityRecoveryService.sendForgotPasswordOtp(request.email());
        return ResponseEntity.ok(
                new MessageResponse("If this account exists, a 6-digit recovery OTP has been sent via email.")
        );
    }

    @PostMapping("/reset-password")
    public ResponseEntity<MessageResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        securityRecoveryService.resetPassword(
                request.email(),
                request.otpCode(),
                request.recoveryKey(),
                request.newPassword()
        );
        return ResponseEntity.ok(
                new MessageResponse("Master Password reset successful. Sign in with your new credentials.")
        );
    }

    private static String resolveClientIp(HttpServletRequest req) {
        if (req == null) return null;
        String forwarded = req.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }
}
