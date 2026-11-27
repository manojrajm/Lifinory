package com.lifnory.circle.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record NominationItemDto(
        UUID id,
        String ownerName,
        String ownerEmail,
        String relationship,
        int delayHours,
        String status,
        List<String> allowedCategoryNames,
        HandoverRequestDto latestHandover,
        Instant createdAt
) {}
