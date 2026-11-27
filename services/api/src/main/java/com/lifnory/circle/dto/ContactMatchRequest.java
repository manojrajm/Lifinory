package com.lifnory.circle.dto;

import java.util.List;

public record ContactMatchRequest(
        List<String> emailHashes,
        List<String> phoneHashes
) {}
