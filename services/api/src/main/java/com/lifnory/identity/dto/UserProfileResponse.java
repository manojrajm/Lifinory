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
    UUID vaultId,
    Instant createdAt
) {}
