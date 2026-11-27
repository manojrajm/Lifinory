package com.lifnory.circle.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record HandoverRequestDto(
        UUID id,
        UUID nomineeLinkId,
        String nomineeName,
        String nomineeEmail,
        String ownerName,
        String reason,
        String status,
        Instant requestedAt,
        Instant releaseAt,
        Instant resolvedAt,
        List<String> allowedCategoryNames
) {}
