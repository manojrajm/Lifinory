package com.lifnory.sharing.dto;

import java.time.Instant;
import java.util.UUID;

public record ShareLinkDto(
        UUID id,
        UUID documentId,
        String documentTitle,
        String documentType,
        String contentType,
        String shareToken,
        String shareUrl,
        String recipientLabel,
        boolean allowDownload,
        boolean pinProtected,
        Integer maxViews,
        int viewCount,
        String effectiveStatus,
        Instant expiresAt,
        Instant revokedAt,
        Instant lastAccessedAt,
        Instant createdAt
) {
}
