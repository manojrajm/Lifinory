package com.lifnory.notification.dto;

import java.time.Instant;
import java.util.UUID;

public record AppNotificationDto(
        UUID id,
        String type,
        String title,
        String body,
        String targetRoute,
        UUID resourceId,
        boolean read,
        Instant createdAt
) {}
