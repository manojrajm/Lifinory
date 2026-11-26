package com.lifnory.identity.infrastructure;

import com.lifnory.identity.domain.MfaBackupCode;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface MfaBackupCodeRepository extends JpaRepository<MfaBackupCode, UUID> {
    List<MfaBackupCode> findByUserIdAndUsedAtIsNullOrderByCreatedAtAsc(UUID userId);
    long countByUserIdAndUsedAtIsNull(UUID userId);
    void deleteByUserId(UUID userId);
}
