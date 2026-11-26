package com.lifnory.identity.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
    @NotBlank(message = "Email is required")
    @Email(message = "Please enter a valid email address")
    String email,
    String otpCode,
    String recoveryKey,
    @NotBlank(message = "New password is required")
    @Size(min = 8, max = 128, message = "New password must be at least 8 characters")
    String newPassword
) {}
