package com.lifnory.audit.dto;

import com.lifnory.audit.domain.AuditCategory;

import java.time.Instant;
import java.util.UUID;

public record AuditLogDto(
        UUID id,
        AuditCategory category,
        String action,
        String summary,
        String actorLabel,
        UUID resourceId,
        String ipAddress,
        Instant createdAt
) {
}
