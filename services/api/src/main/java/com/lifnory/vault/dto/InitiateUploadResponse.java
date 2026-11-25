package com.lifnory.vault.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record InitiateUploadResponse(
    UUID documentId,
    UUID versionId,
    String objectKey,
    String uploadUrl,
    String httpMethod,
    Map<String, String> requiredHeaders,
    Instant expiresAt
) {}
