package com.lifnory.vault.infrastructure;

import com.lifnory.vault.domain.VaultCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface VaultCategoryRepository extends JpaRepository<VaultCategory, UUID> {
    List<VaultCategory> findByVaultIdOrderByIsSystemDescNameAsc(UUID vaultId);
    Optional<VaultCategory> findByVaultIdAndSlug(UUID vaultId, String slug);
}
