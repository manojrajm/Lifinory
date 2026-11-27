package com.lifnory.circle.dto;

import jakarta.validation.constraints.*;

import java.util.List;
import java.util.UUID;

public record CreateNomineeRequest(
        @NotBlank(message = "Nominee name is required")
        @Size(max = 160)
        String nomineeName,

        @Email(message = "Invalid email format")
        @Size(max = 320)
        String nomineeEmail,

        @Size(max = 20)
        String nomineePhoneE164,

        UUID nomineeUserId,

        @NotBlank(message = "Relationship is required")
        @Size(max = 60)
        String relationship,

        @NotEmpty(message = "Select at least one vault category")
        List<UUID> allowedCategoryIds,

        @NotNull
        @Min(24)
        @Max(72)
        Integer delayHours
) {}
