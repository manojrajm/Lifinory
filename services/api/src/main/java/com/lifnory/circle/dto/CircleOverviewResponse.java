package com.lifnory.circle.dto;

import java.util.List;

public record CircleOverviewResponse(
        List<NomineeSummaryDto> myNominees,
        List<HandoverRequestDto> incomingAlerts,
        List<NominationItemDto> myNominations,
        int verifiedNomineeCount,
        int activeChallengeCount
) {}
