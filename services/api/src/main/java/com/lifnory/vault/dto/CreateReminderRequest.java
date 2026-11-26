package com.lifnory.vault.dto;

import com.lifnory.vault.domain.ReminderRecurrence;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CreateReminderRequest(
    @NotBlank(message = "Reminder title is required")
    @Size(max = 160, message = "Title must be 160 characters or less")
    String title,
    String notes,
    @NotNull(message = "Due date is required")
    LocalDate dueDate,
    UUID documentId,
    ReminderRecurrence recurrence,
    List<Integer> leadDays,
    @Min(0) @Max(23) Integer alertHour,
    @Min(0) @Max(59) Integer alertMinute
) {}
