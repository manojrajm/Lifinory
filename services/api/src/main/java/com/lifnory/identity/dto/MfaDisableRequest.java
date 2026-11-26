package com.lifnory.identity.dto;

import jakarta.validation.constraints.NotBlank;

public record MfaDisableRequest(
    @NotBlank(message = "Master password is required")
    String currentPassword,
    @NotBlank(message = "6-digit authenticator or backup code is required")
    String code
) {}
