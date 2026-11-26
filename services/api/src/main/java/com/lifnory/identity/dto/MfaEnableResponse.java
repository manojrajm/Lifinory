package com.lifnory.identity.dto;

import java.time.Instant;
import java.util.List;

public record MfaEnableResponse(
    boolean mfaEnabled,
    Instant mfaEnabledAt,
    List<String> backupCodes
) {}
