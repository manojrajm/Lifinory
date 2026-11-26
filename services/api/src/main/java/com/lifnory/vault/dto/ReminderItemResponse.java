package com.lifnory.vault.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record ReminderItemResponse(
    String id,
    String sourceType, // "DOCUMENT" | "CUSTOM"
    UUID documentId,
    UUID reminderId,
    String title,
    String notes,
    String categoryName,
    String categorySlug,
    LocalDate dueDate,
    long daysRemaining,
    String urgency, // "OVERDUE" | "CRITICAL" | "UPCOMING" | "SCHEDULED" | "COMPLETED"
    String recurrence,
    List<Integer> leadDays,
    int alertHour,
    int alertMinute,
    String status, // "ACTIVE" | "SNOOZED" | "COMPLETED"
    LocalDate snoozedUntil,
    Instant completedAt
) {}
