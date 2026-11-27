package com.lifnory.sharing.dto;

import java.time.Instant;

public record PublicShareAccessResponse(
        String accessUrl,
        String documentTitle,
        String contentType,
        boolean allowDownload,
        String watermarkText,
        Integer remainingViews,
        Instant streamExpiresAt
) {
}
