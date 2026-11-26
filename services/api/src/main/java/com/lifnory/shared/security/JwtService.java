package com.lifnory.shared.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Service for generating, signing, and validating JSON Web Tokens (JWT).
 * Separates full Vault Access tokens from short-lived MFA Challenge tokens.
 */
@Service
public class JwtService {

    public static final String PURPOSE_VAULT_ACCESS = "VAULT_ACCESS";
    public static final String PURPOSE_MFA_CHALLENGE = "MFA_CHALLENGE";

    private final SecretKey secretKey;
    private final long expirationSeconds;

    public JwtService(
            @Value("${security.jwt.secret:lifnory_super_secret_jwt_signing_key_at_least_256_bits_long_123456}") String secret,
            @Value("${security.jwt.expiration-seconds:86400}") long expirationSeconds
    ) {
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.secretKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationSeconds = expirationSeconds;
    }

    public String generateToken(UUID userId, String email, UUID vaultId) {
        return generateToken(userId, email, vaultId, null);
    }

    public String generateToken(UUID userId, String email, UUID vaultId, UUID sessionId) {
        Instant now = Instant.now();
        Instant expiry = now.plus(expirationSeconds, ChronoUnit.SECONDS);

        Map<String, Object> claims = new HashMap<>();
        claims.put("email", email);
        claims.put("purpose", PURPOSE_VAULT_ACCESS);
        if (vaultId != null) {
            claims.put("vaultId", vaultId.toString());
        }
        if (sessionId != null) {
            claims.put("sid", sessionId.toString());
        }

        return Jwts.builder()
                .subject(userId.toString())
                .claims(claims)
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(secretKey)
                .compact();
    }

    /**
     * Generates a 5-minute single-purpose challenge token when 2FA verification is pending.
     */
    public String generateMfaChallengeToken(UUID userId, String email) {
        Instant now = Instant.now();
        Instant expiry = now.plus(5, ChronoUnit.MINUTES);

        Map<String, Object> claims = new HashMap<>();
        claims.put("email", email);
        claims.put("purpose", PURPOSE_MFA_CHALLENGE);

        return Jwts.builder()
                .subject(userId.toString())
                .claims(claims)
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(secretKey)
                .compact();
    }

    public Claims extractClaims(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public UUID extractUserId(String token) {
        return UUID.fromString(extractClaims(token).getSubject());
    }

    /**
     * Validates a full vault access token (rejects MFA challenge tokens).
     */
    public boolean isAccessTokenValid(String token) {
        try {
            Claims claims = extractClaims(token);
            if (!claims.getExpiration().after(new Date())) {
                return false;
            }
            String purpose = claims.get("purpose", String.class);
            return purpose == null || PURPOSE_VAULT_ACCESS.equals(purpose);
        } catch (Exception e) {
            return false;
        }
    }

    public boolean isTokenValid(String token) {
        return isAccessTokenValid(token);
    }

    /**
     * Validates an MFA challenge token and returns the challenged user's UUID.
     */
    public UUID validateMfaChallengeToken(String challengeToken) {
        Claims claims = extractClaims(challengeToken);
        if (!claims.getExpiration().after(new Date())) {
            throw new IllegalArgumentException("2FA challenge expired. Please sign in again.");
        }
        String purpose = claims.get("purpose", String.class);
        if (!PURPOSE_MFA_CHALLENGE.equals(purpose)) {
            throw new IllegalArgumentException("Invalid 2FA challenge token.");
        }
        return UUID.fromString(claims.getSubject());
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }
}
