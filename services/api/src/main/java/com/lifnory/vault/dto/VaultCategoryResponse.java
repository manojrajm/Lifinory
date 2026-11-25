package com.lifnory.vault.dto;

import java.util.UUID;

public record VaultCategoryResponse(
    UUID id,
    String name,
    String slug,
    String iconKey,
    boolean isSystem
) {}
