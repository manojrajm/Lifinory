package com.lifnory.identity.dto;

import jakarta.validation.constraints.NotBlank;

public record AvatarConfirmRequest(
    @NotBlank(message = "Object key is required")
    String objectKey
) {}
