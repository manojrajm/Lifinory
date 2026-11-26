package com.lifnory.identity.dto;

import jakarta.validation.constraints.NotBlank;

public record GenerateRecoveryKeyRequest(
    @NotBlank(message = "Master password is required")
    String currentPassword
) {}
