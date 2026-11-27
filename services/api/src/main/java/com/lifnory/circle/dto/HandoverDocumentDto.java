package com.lifnory.circle.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record HandoverDocumentDto(
        UUID id,
        UUID categoryId,
        String categoryName,
        String displayName,
        String documentType,
        LocalDate expiryDate,
        long sizeBytes,
        String originalFilename,
        String contentType,
        Instant createdAt
) {}
