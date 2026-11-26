package com.lifnory.identity.infrastructure;

import com.lifnory.identity.domain.UserSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserSessionRepository extends JpaRepository<UserSession, UUID> {

    List<UserSession> findByUserIdAndRevokedFalseAndExpiresAtAfterOrderByLastActiveAtDesc(UUID userId, Instant now);

    long countByUserIdAndRevokedFalseAndExpiresAtAfter(UUID userId, Instant now);

    Optional<UserSession> findByIdAndUserId(UUID id, UUID userId);

    boolean existsByIdAndRevokedFalseAndExpiresAtAfter(UUID id, Instant now);

    @Modifying
    @Query("UPDATE UserSession s SET s.revoked = true WHERE s.userId = :userId AND s.revoked = false")
    void revokeAllForUser(@Param("userId") UUID userId);

    @Modifying
    @Query("UPDATE UserSession s SET s.revoked = true WHERE s.userId = :userId AND s.id <> :currentSessionId AND s.revoked = false")
    void revokeOtherSessionsForUser(@Param("userId") UUID userId, @Param("currentSessionId") UUID currentSessionId);
}
