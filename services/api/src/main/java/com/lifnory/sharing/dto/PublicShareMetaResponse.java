package com.lifnory.sharing.dto;

import java.time.Instant;

public record PublicShareMetaResponse(
        String shareToken,
        String ownerName,
        String documentTitle,
        String contentType,
        long sizeBytes,
        String recipientLabel,
        boolean allowDownload,
        boolean pinProtected,
        Integer remainingViews,
        String effectiveStatus,
        Instant expiresAt
) {
}
