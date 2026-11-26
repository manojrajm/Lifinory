package com.lifnory.identity.dto;

import java.time.Instant;

public record RecoveryKeyResponse(
    String recoveryKey,
    String hint,
    Instant createdAt
) {}
