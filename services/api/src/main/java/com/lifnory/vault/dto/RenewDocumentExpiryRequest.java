package com.lifnory.vault.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record RenewDocumentExpiryRequest(
    @NotNull(message = "New expiry date is required")
    LocalDate newExpiryDate
) {}
