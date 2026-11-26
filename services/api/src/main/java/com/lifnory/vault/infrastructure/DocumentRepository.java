package com.lifnory.vault.infrastructure;

import com.lifnory.vault.domain.Document;
import com.lifnory.vault.domain.DocumentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface DocumentRepository extends JpaRepository<Document, UUID> {
    List<Document> findByVaultIdAndStatusAndDeletedAtIsNullOrderByCreatedAtDesc(UUID vaultId, DocumentStatus status);
    List<Document> findByVaultIdAndCategoryIdAndStatusAndDeletedAtIsNullOrderByCreatedAtDesc(UUID vaultId, UUID categoryId, DocumentStatus status);
    List<Document> findByVaultIdAndStatusNotAndDeletedAtIsNullOrderByCreatedAtDesc(UUID vaultId, DocumentStatus status);
    List<Document> findByVaultIdAndCategoryIdAndStatusNotAndDeletedAtIsNullOrderByCreatedAtDesc(UUID vaultId, UUID categoryId, DocumentStatus status);
    Optional<Document> findByIdAndVaultIdAndDeletedAtIsNull(UUID id, UUID vaultId);

    @Query("""
        SELECT COALESCE(SUM(v.sizeBytes), 0)
        FROM Document d, DocumentVersion v
        WHERE d.currentVersionId = v.id
          AND d.vaultId = :vaultId
          AND d.deletedAt IS NULL
          AND d.status = com.lifnory.vault.domain.DocumentStatus.ACTIVE
    """)
    long sumActiveStorageBytesByVaultId(@Param("vaultId") UUID vaultId);
}
