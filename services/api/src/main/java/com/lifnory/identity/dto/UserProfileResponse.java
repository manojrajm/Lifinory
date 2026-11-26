package com.lifnory.identity.dto;

import java.time.Instant;
import java.util.UUID;

public record UserProfileResponse(
    UUID id,
    String email,
    String fullName,
    String phoneE164,
    String status,
    boolean mfaEnabled,
    Instant mfaEnabledAt,
    UUID vaultId,
    Instant createdAt,
    String avatarUrl,
    boolean hasAvatar,
    boolean recoveryKeyConfigured,
    String recoveryKeyHint,
    Instant recoveryKeyCreatedAt,
    Instant passwordUpdatedAt,
    long storageUsedBytes,
    long storageQuotaBytes,
    long activeSessionCount
) {}
