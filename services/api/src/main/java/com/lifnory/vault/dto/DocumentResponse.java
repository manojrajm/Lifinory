package com.lifnory.vault.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record DocumentResponse(
    UUID id,
    UUID vaultId,
    UUID categoryId,
    String displayName,
    String description,
    String documentType,
    LocalDate issueDate,
    LocalDate expiryDate,
    String status,
    int currentVersionNumber,
    String originalFilename,
    String contentType,
    long sizeBytes,
    Instant createdAt,
    Instant updatedAt
) {}
