package com.lifnory.vault.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDate;
import java.util.UUID;

public record InitiateUploadRequest(
    @NotBlank(message = "Document display name is required")
    String displayName,

    @NotBlank(message = "Document type is required")
    String documentType,

    String description,
    UUID categoryId,

    @NotBlank(message = "Original filename is required")
    String originalFilename,

    @NotBlank(message = "Content-Type is required")
    String contentType,

    @NotNull(message = "File size is required")
    @Positive(message = "File size must be greater than zero")
    Long sizeBytes,

    LocalDate issueDate,
    LocalDate expiryDate,
    Boolean encrypted,
    String encryptionAlgo,
    String wrappedDek,
    String ivBase64,
    Long plaintextSizeBytes
) {}
