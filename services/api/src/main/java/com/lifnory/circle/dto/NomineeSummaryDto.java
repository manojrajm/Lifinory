package com.lifnory.circle.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record NomineeSummaryDto(
        UUID id,
        String nomineeName,
        String nomineeEmail,
        String nomineePhoneE164,
        boolean linkedAccount,
        String relationship,
        int delayHours,
        String status,
        String inviteToken,
        List<UUID> allowedCategoryIds,
        List<String> allowedCategoryNames,
        HandoverRequestDto latestHandover,
        Instant createdAt
) {}
