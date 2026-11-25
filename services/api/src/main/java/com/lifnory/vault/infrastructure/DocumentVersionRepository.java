package com.lifnory.vault.infrastructure;

import com.lifnory.vault.domain.DocumentVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface DocumentVersionRepository extends JpaRepository<DocumentVersion, UUID> {
    Optional<DocumentVersion> findByDocumentIdAndVersionNumber(UUID documentId, int versionNumber);
    Optional<DocumentVersion> findByObjectKey(String objectKey);
    List<DocumentVersion> findByDocumentIdOrderByVersionNumberDesc(UUID documentId);
}
