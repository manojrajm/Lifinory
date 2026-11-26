package com.lifnory.identity.dto;

import jakarta.validation.constraints.NotBlank;

public record MfaEnableRequest(
    @NotBlank(message = "6-digit authenticator code is required")
    String code
) {}
