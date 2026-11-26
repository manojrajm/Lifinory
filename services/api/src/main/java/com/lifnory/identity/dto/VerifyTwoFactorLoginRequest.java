package com.lifnory.identity.dto;

import jakarta.validation.constraints.NotBlank;

public record VerifyTwoFactorLoginRequest(
    @NotBlank(message = "2FA challenge token is required")
    String challengeToken,
    @NotBlank(message = "Verification code is required")
    String code
) {}
