package com.lifnory.circle.dto;

import java.util.UUID;

public record MatchedContactDto(
        String hash,
        String kind,
        UUID userId,
        String fullName,
        String maskedEmail,
        String maskedPhone
) {}
