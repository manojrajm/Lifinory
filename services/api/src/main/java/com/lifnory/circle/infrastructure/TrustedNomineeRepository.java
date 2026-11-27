package com.lifnory.circle.infrastructure;

import com.lifnory.circle.domain.NomineeStatus;
import com.lifnory.circle.domain.TrustedNominee;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TrustedNomineeRepository extends JpaRepository<TrustedNominee, UUID> {

    List<TrustedNominee> findByOwnerUserIdAndStatusNotOrderByCreatedAtDesc(UUID ownerUserId, NomineeStatus excludedStatus);

    Optional<TrustedNominee> findByIdAndOwnerUserId(UUID id, UUID ownerUserId);

    Optional<TrustedNominee> findByOwnerUserIdAndNomineeEmailIgnoreCaseAndStatusNot(
            UUID ownerUserId,
            String nomineeEmail,
            NomineeStatus excludedStatus
    );

    @Query("""
        SELECT n FROM TrustedNominee n
        WHERE n.status <> com.lifnory.circle.domain.NomineeStatus.REVOKED
          AND (n.nomineeUserId = :userId OR lower(n.nomineeEmail) = lower(:email))
        ORDER BY n.createdAt DESC
    """)
    List<TrustedNominee> findNominationsForUser(@Param("userId") UUID userId, @Param("email") String email);

    Optional<TrustedNominee> findByInviteToken(String inviteToken);
}
