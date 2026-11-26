package com.lifnory.vault.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record SnoozeReminderRequest(
    @Min(1) @Max(90) int days
) {}
