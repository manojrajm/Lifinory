package com.lifnory.vault.dto;

import java.util.List;

public record ReminderFeedResponse(
    int compliancePercent,
    int totalActiveCount,
    int overdueCount,
    int due7Count,
    int due30Count,
    int healthyCount,
    int urgentBadgeCount,
    List<ReminderItemResponse> items
) {}
