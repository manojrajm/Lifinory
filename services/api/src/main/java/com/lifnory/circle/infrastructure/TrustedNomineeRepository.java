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

    @Query(value = """
        SELECT * FROM trusted_nominees n
        WHERE n.owner_user_id = :ownerUserId
          AND n.status <> 'REVOKED'
          AND n.nominee_phone_e164 IS NOT NULL
          AND right(regexp_replace(n.nominee_phone_e164, '[^0-9]', '', 'g'), 10) = :phoneTail
        LIMIT 1
    """, nativeQuery = true)
    Optional<TrustedNominee> findActiveByOwnerAndPhoneTail(
            @Param("ownerUserId") UUID ownerUserId,
            @Param("phoneTail") String phoneTail
    );

    @Query(value = """
        SELECT * FROM trusted_nominees n
        WHERE n.status <> 'REVOKED'
          AND (
            n.nominee_user_id = :userId
            OR (n.nominee_email IS NOT NULL AND lower(n.nominee_email) = lower(:email))
            OR (:phoneTail IS NOT NULL AND n.nominee_phone_e164 IS NOT NULL
                AND right(regexp_replace(n.nominee_phone_e164, '[^0-9]', '', 'g'), 10) = :phoneTail)
          )
        ORDER BY n.created_at DESC
    """, nativeQuery = true)
    List<TrustedNominee> findNominationsForUser(
            @Param("userId") UUID userId,
            @Param("email") String email,
            @Param("phoneTail") String phoneTail
    );

    Optional<TrustedNominee> findByInviteToken(String inviteToken);
}
