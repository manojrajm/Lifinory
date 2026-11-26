package com.lifnory.vault.dto;

import com.lifnory.vault.domain.ReminderRecurrence;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record UpdateReminderRequest(
    @Size(max = 160) String title,
    String notes,
    LocalDate dueDate,
    UUID documentId,
    ReminderRecurrence recurrence,
    List<Integer> leadDays,
    @Min(0) @Max(23) Integer alertHour,
    @Min(0) @Max(59) Integer alertMinute
) {}
