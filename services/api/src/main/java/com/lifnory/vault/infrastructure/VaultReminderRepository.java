package com.lifnory.vault.infrastructure;

import com.lifnory.vault.domain.VaultReminder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface VaultReminderRepository extends JpaRepository<VaultReminder, UUID> {
    List<VaultReminder> findByUserIdAndVaultIdOrderByDueDateAsc(UUID userId, UUID vaultId);
    Optional<VaultReminder> findByIdAndUserIdAndVaultId(UUID id, UUID userId, UUID vaultId);
}
