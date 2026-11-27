package com.lifnory.sharing.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateShareLinkRequest(
        @NotNull(message = "Document ID is required")
        UUID documentId,

        @NotBlank(message = "Recipient label is required")
        @Size(max = 160, message = "Recipient label must be at most 160 characters")
        String recipientLabel,

        @Min(value = 1, message = "Expiry must be at least 1 hour")
        @Max(value = 168, message = "Expiry must be at most 168 hours")
        int expiryHours,

        boolean allowDownload,

        @Pattern(regexp = "^$|^[0-9]{4,8}$", message = "PIN must be 4 to 8 digits")
        String pin,

        boolean singleView
) {
}
