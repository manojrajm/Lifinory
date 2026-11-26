package com.lifnory.identity.dto;

import java.time.Instant;
import java.util.UUID;

public record UserSessionResponse(
    UUID id,
    String deviceName,
    String ipAddress,
    boolean current,
    Instant createdAt,
    Instant lastActiveAt,
    Instant expiresAt
) {}
