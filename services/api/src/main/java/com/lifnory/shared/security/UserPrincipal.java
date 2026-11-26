package com.lifnory.shared.security;

import java.util.UUID;

/**
 * Lightweight security principal representing the authenticated user and active session.
 */
public record UserPrincipal(
    UUID userId,
    String email,
    UUID vaultId,
    UUID sessionId
) {
    public UserPrincipal(UUID userId, String email, UUID vaultId) {
        this(userId, email, vaultId, null);
    }
}
