package com.lifnory.identity.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
    @NotBlank(message = "Full name is required")
    @Size(min = 2, max = 160, message = "Full name must be between 2 and 160 characters")
    String fullName,
    @Size(max = 20, message = "Phone number cannot exceed 20 characters")
    String phoneE164
) {}
