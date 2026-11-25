package com.lifnory.shared.security;

import java.util.UUID;

/**
 * Lightweight security principal representing the authenticated user in the Spring Security context.
 */
public record UserPrincipal(
    UUID userId,
    String email,
    UUID vaultId
) {}
