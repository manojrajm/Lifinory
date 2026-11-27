package com.lifnory.sharing.infrastructure;

import com.lifnory.sharing.domain.DocumentShareLink;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DocumentShareLinkRepository extends JpaRepository<DocumentShareLink, UUID> {

    List<DocumentShareLink> findByOwnerUserIdOrderByCreatedAtDesc(UUID ownerUserId);

    Optional<DocumentShareLink> findByShareToken(String shareToken);

    Optional<DocumentShareLink> findByIdAndOwnerUserId(UUID id, UUID ownerUserId);
}
