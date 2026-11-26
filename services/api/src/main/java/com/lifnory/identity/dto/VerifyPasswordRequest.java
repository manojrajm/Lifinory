package com.lifnory.identity.dto;

import jakarta.validation.constraints.NotBlank;

public record VerifyPasswordRequest(
    @NotBlank(message = "Master password is required")
    String password
) {}
