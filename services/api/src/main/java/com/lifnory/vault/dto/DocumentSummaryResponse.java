package com.lifnory.vault.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record DocumentSummaryResponse(
    UUID id,
    UUID categoryId,
    String displayName,
    String documentType,
    LocalDate expiryDate,
    long sizeBytes,
    String status,
    Instant createdAt
) {}
