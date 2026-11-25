package com.lifnory.vault.infrastructure;

import com.lifnory.vault.domain.Vault;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface VaultRepository extends JpaRepository<Vault, UUID> {
    Optional<Vault> findByOwnerUserId(UUID ownerUserId);
    boolean existsByOwnerUserId(UUID ownerUserId);
}
