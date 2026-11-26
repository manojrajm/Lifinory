package com.lifnory.identity.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

public record AvatarUploadUrlRequest(
    @NotBlank(message = "Content type is required")
    String contentType,
    @Positive(message = "File size must be positive")
    @Max(value = 2097152, message = "Avatar image must be 2 MB or smaller")
    long sizeBytes
) {}
