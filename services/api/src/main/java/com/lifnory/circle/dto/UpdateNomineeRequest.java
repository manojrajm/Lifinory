package com.lifnory.circle.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record UpdateNomineeRequest(
        @Size(max = 60)
        String relationship,

        @NotEmpty(message = "Select at least one vault category")
        List<UUID> allowedCategoryIds,

        @Min(24)
        @Max(72)
        Integer delayHours
) {}
