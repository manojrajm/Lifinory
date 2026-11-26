package com.lifnory.identity.application;

import com.lifnory.identity.domain.UserSession;
import com.lifnory.identity.dto.UserSessionResponse;
import com.lifnory.identity.infrastructure.UserSessionRepository;
import com.lifnory.shared.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

/**
 * Manages active device sessions for audit visibility and remote revocation.
 */
@Service
@RequiredArgsConstructor
public class SessionService {

    private final UserSessionRepository sessionRepository;

    @Transactional
    public UserSession createSession(UUID userId, String ipAddress, String userAgent, long ttlSeconds) {
        String randomSeed = UUID.randomUUID() + ":" + Instant.now().toEpochMilli();
        UserSession session = UserSession.builder()
                .userId(userId)
                .refreshTokenHash(sha256Hex(randomSeed))
                .ipAddress(truncate(ipAddress, 64))
                .userAgent(truncate(userAgent, 500))
                .deviceName(parseDeviceLabel(userAgent))
                .revoked(false)
                .expiresAt(Instant.now().plus(ttlSeconds, ChronoUnit.SECONDS))
                .lastActiveAt(Instant.now())
                .build();
        return sessionRepository.save(session);
    }

    @Transactional(readOnly = true)
    public List<UserSessionResponse> listActiveSessions(UUID userId, UUID currentSessionId) {
        return sessionRepository
                .findByUserIdAndRevokedFalseAndExpiresAtAfterOrderByLastActiveAtDesc(userId, Instant.now())
                .stream()
                .map(s -> new UserSessionResponse(
                        s.getId(),
                        s.getDeviceName() != null ? s.getDeviceName() : "Mobile / Web Client",
                        s.getIpAddress() != null ? s.getIpAddress() : "Unknown",
                        currentSessionId != null && currentSessionId.equals(s.getId()),
                        s.getCreatedAt(),
                        s.getLastActiveAt(),
                        s.getExpiresAt()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public long countActiveSessions(UUID userId) {
        return sessionRepository.countByUserIdAndRevokedFalseAndExpiresAtAfter(userId, Instant.now());
    }

    @Transactional
    public void revokeSession(UUID userId, UUID sessionId) {
        UserSession session = sessionRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new BadRequestException("Session not found."));
        session.setRevoked(true);
        sessionRepository.save(session);
    }

    @Transactional
    public void revokeOtherSessions(UUID userId, UUID currentSessionId) {
        if (currentSessionId == null) {
            sessionRepository.revokeAllForUser(userId);
        } else {
            sessionRepository.revokeOtherSessionsForUser(userId, currentSessionId);
        }
    }

    @Transactional
    public void revokeAllSessions(UUID userId) {
        sessionRepository.revokeAllForUser(userId);
    }

    public static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private static String parseDeviceLabel(String ua) {
        if (ua == null || ua.isBlank()) return "Lifnory Mobile App";
        String lower = ua.toLowerCase();
        if (lower.contains("okhttp") || lower.contains("android") || lower.contains("expo")) {
            return "Android Device (Lifnory App)";
        }
        if (lower.contains("iphone") || lower.contains("ipad") || lower.contains("cfnetwork")) {
            return "iOS Device (Lifnory App)";
        }
        if (lower.contains("chrome") || lower.contains("mozilla") || lower.contains("safari")) {
            return "Web Browser Session";
        }
        if (lower.contains("python") || lower.contains("curl")) {
            return "API Diagnostic Client";
        }
        return "Lifnory Client";
    }

    private static String truncate(String val, int max) {
        if (val == null) return null;
        return val.length() <= max ? val : val.substring(0, max);
    }
}
