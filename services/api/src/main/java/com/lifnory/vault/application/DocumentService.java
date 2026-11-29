package com.lifnory.vault.application;

import com.lifnory.audit.application.AuditLogService;
import com.lifnory.audit.domain.AuditCategory;
import com.lifnory.shared.storage.DownloadAuthorization;
import com.lifnory.shared.storage.ObjectStorage;
import com.lifnory.shared.storage.StoredObjectHead;
import com.lifnory.shared.storage.UploadAuthorization;
import com.lifnory.vault.domain.*;
import com.lifnory.vault.dto.*;
import com.lifnory.vault.infrastructure.DocumentRepository;
import com.lifnory.vault.infrastructure.DocumentVersionRepository;
import com.lifnory.vault.infrastructure.VaultCategoryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private final DocumentRepository documentRepository;
    private final DocumentVersionRepository documentVersionRepository;
    private final VaultCategoryRepository vaultCategoryRepository;
    private final ObjectStorage objectStorage;
    private final AuditLogService auditLogService;

    public DocumentService(
            DocumentRepository documentRepository,
            DocumentVersionRepository documentVersionRepository,
            VaultCategoryRepository vaultCategoryRepository,
            ObjectStorage objectStorage,
            AuditLogService auditLogService
    ) {
        this.documentRepository = documentRepository;
        this.documentVersionRepository = documentVersionRepository;
        this.vaultCategoryRepository = vaultCategoryRepository;
        this.objectStorage = objectStorage;
        this.auditLogService = auditLogService;
    }

    /**
     * Step 1 of Direct-to-S3 Upload:
     * Creates PENDING document and version metadata, and issues a short-lived pre-signed PUT URL.
     */
    @Transactional
    public InitiateUploadResponse initiateUpload(UUID userId, UUID vaultId, InitiateUploadRequest request) {
        return initiateUpload(userId, vaultId, request, null);
    }

    @Transactional
    public InitiateUploadResponse initiateUpload(
            UUID userId,
            UUID vaultId,
            InitiateUploadRequest request,
            URI publicEndpointOverride
    ) {
        UUID versionId = UUID.randomUUID();
        // Opaque object key: vault-objects/{vaultId}/{randomUuid}/{versionId}.blob
        String objectKey = String.format("vault-objects/%s/%s/%s.blob", vaultId, UUID.randomUUID(), versionId);

        Document doc = new Document(
                vaultId,
                request.categoryId(),
                userId,
                request.displayName(),
                request.documentType(),
                request.description()
        );
        doc.setIssueDate(request.issueDate());
        doc.setExpiryDate(request.expiryDate());
        doc = documentRepository.save(doc);

        DocumentVersion version = new DocumentVersion(
                doc.getId(),
                1,
                objectKey,
                request.originalFilename(),
                request.contentType(),
                request.sizeBytes()
        );
        if (Boolean.TRUE.equals(request.encrypted())) {
            version.setEncrypted(true);
            version.setClientEncryptionAlgo(
                    request.encryptionAlgo() != null && !request.encryptionAlgo().isBlank()
                            ? request.encryptionAlgo().trim()
                            : "AES-256-GCM-V1"
            );
            version.setWrappedDek(request.wrappedDek());
            version.setIvBase64(request.ivBase64());
            version.setPlaintextSizeBytes(request.plaintextSizeBytes());
        }
        version = documentVersionRepository.save(version);

        String uploadContentType = Boolean.TRUE.equals(request.encrypted())
                ? "application/octet-stream"
                : request.contentType();

        UploadAuthorization uploadAuth = objectStorage.createUploadAuthorization(
                objectKey,
                uploadContentType,
                request.sizeBytes(),
                publicEndpointOverride
        );

        log.info("Initiated upload session for doc '{}' (ID: {}). ObjectKey: {}",
                doc.getDisplayName(), doc.getId(), objectKey);

        return new InitiateUploadResponse(
                doc.getId(),
                version.getId(),
                objectKey,
                uploadAuth.uploadUrl().toString(),
                uploadAuth.httpMethod(),
                uploadAuth.requiredHeaders(),
                uploadAuth.expiresAt()
        );
    }

    /**
     * Step 2 of Direct-to-S3 Upload:
     * Verifies that the binary arrived in object storage, validates size, and marks document ACTIVE.
     */
    @Transactional
    public DocumentResponse completeUpload(UUID userId, UUID vaultId, UUID documentId, CompleteUploadRequest request) {
        Document doc = documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(documentId, vaultId)
                .orElseThrow(() -> new IllegalArgumentException("Document not found: " + documentId));

        DocumentVersion version = documentVersionRepository.findByDocumentIdAndVersionNumber(documentId, 1)
                .orElseThrow(() -> new IllegalStateException("Pending document version not found"));

        // Inspect object directly in MinIO / S3 storage
        StoredObjectHead head = objectStorage.head(version.getObjectKey());
        if (head == null) {
            throw new IllegalStateException("Object not found in storage. Ensure file was uploaded via pre-signed URL.");
        }

        if (head.contentLength() <= 0) {
            throw new IllegalStateException("Uploaded object is empty.");
        }

        // Mark version verified
        version.setUploadStatus(VersionUploadStatus.VERIFIED);
        version.setUploadedAt(Instant.now());
        if (request != null && request.checksumSha256() != null) {
            version.setChecksumSha256(request.checksumSha256());
        }
        documentVersionRepository.save(version);

        // Mark document active
        doc.setStatus(DocumentStatus.ACTIVE);
        doc.setCurrentVersionId(version.getId());
        doc.setUpdatedAt(Instant.now());
        doc = documentRepository.save(doc);

        log.info("Document verified & activated successfully. Document ID: {}", doc.getId());
        auditLogService.record(
                userId,
                AuditCategory.VAULT,
                "DOCUMENT_UPLOADED",
                "Uploaded " + doc.getDisplayName(),
                null,
                doc.getId(),
                null
        );

        return mapToResponse(doc, version);
    }

    /**
     * Issues a short-lived pre-signed download GET URL for an authorized user.
     */
    @Transactional(readOnly = true)
    public DownloadAuthorization getDownloadAuthorization(UUID userId, UUID vaultId, UUID documentId) {
        return getDownloadAuthorization(userId, vaultId, documentId, null);
    }

    @Transactional(readOnly = true)
    public DownloadAuthorization getDownloadAuthorization(
            UUID userId,
            UUID vaultId,
            UUID documentId,
            URI publicEndpointOverride
    ) {
        Document doc = documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(documentId, vaultId)
                .orElseThrow(() -> new IllegalArgumentException("Document not found: " + documentId));

        if (doc.getStatus() != DocumentStatus.ACTIVE) {
            throw new IllegalStateException("Cannot download document in status: " + doc.getStatus());
        }

        DocumentVersion version = documentVersionRepository.findById(doc.getCurrentVersionId())
                .orElseThrow(() -> new IllegalStateException("Current document version not found"));

        return objectStorage.createDownloadAuthorization(version.getObjectKey(), Duration.ofMinutes(15), publicEndpointOverride);
    }

    /**
     * Soft-deletes a document in PostgreSQL and removes its binary object from S3/MinIO storage.
     */
    @Transactional
    public void deleteDocument(UUID userId, UUID vaultId, UUID documentId) {
        Document doc = documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(documentId, vaultId)
                .orElseThrow(() -> new IllegalArgumentException("Document not found: " + documentId));

        UUID versionId = doc.getCurrentVersionId();
        doc.setStatus(DocumentStatus.DELETED);
        doc.setDeletedAt(Instant.now());
        doc.setUpdatedAt(Instant.now());
        documentRepository.save(doc);

        if (versionId != null) {
            documentVersionRepository.findById(versionId).ifPresent(v -> {
                try {
                    objectStorage.delete(v.getObjectKey());
                } catch (Exception e) {
                    log.warn("Soft-deleted doc {}, failed to cleanup storage key {}: {}", documentId, v.getObjectKey(), e.getMessage());
                }
            });
        }
        log.info("Deleted document {} from vault {}", documentId, vaultId);
        auditLogService.record(
                userId,
                AuditCategory.VAULT,
                "DOCUMENT_DELETED",
                "Deleted " + doc.getDisplayName(),
                null,
                doc.getId(),
                null
        );
    }

    @Transactional(readOnly = true)
    public DocumentResponse getDocument(UUID userId, UUID vaultId, UUID documentId) {
        Document doc = documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(documentId, vaultId)
                .orElseThrow(() -> new IllegalArgumentException("Document not found: " + documentId));

        DocumentVersion version = doc.getCurrentVersionId() != null
                ? documentVersionRepository.findById(doc.getCurrentVersionId()).orElse(null)
                : documentVersionRepository.findByDocumentIdAndVersionNumber(documentId, 1).orElse(null);

        return mapToResponse(doc, version);
    }

    @Transactional(readOnly = true)
    public List<DocumentSummaryResponse> listDocuments(UUID userId, UUID vaultId, UUID categoryId) {
        List<Document> docs;
        if (categoryId != null) {
            docs = documentRepository.findByVaultIdAndCategoryIdAndStatusAndDeletedAtIsNullOrderByCreatedAtDesc(
                    vaultId, categoryId, DocumentStatus.ACTIVE);
        } else {
            docs = documentRepository.findByVaultIdAndStatusAndDeletedAtIsNullOrderByCreatedAtDesc(
                    vaultId, DocumentStatus.ACTIVE);
        }

        return docs.stream().map(d -> {
            long size = 0;
            boolean encrypted = false;
            if (d.getCurrentVersionId() != null) {
                var optVer = documentVersionRepository.findById(d.getCurrentVersionId());
                if (optVer.isPresent()) {
                    DocumentVersion v = optVer.get();
                    size = v.getPlaintextSizeBytes() != null ? v.getPlaintextSizeBytes() : v.getSizeBytes();
                    encrypted = v.isEncrypted();
                }
            }
            return new DocumentSummaryResponse(
                    d.getId(),
                    d.getCategoryId(),
                    d.getDisplayName(),
                    d.getDocumentType(),
                    d.getExpiryDate(),
                    size,
                    encrypted,
                    d.getStatus().name(),
                    d.getCreatedAt()
            );
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<VaultCategoryResponse> listCategories(UUID vaultId) {
        return vaultCategoryRepository.findByVaultIdOrderByIsSystemDescNameAsc(vaultId).stream()
                .map(c -> new VaultCategoryResponse(
                        c.getId(),
                        c.getName(),
                        c.getSlug(),
                        c.getIconKey(),
                        c.isSystem()
                )).toList();
    }

    private DocumentResponse mapToResponse(Document doc, DocumentVersion version) {
        long resolvedSize = version != null
                ? (version.getPlaintextSizeBytes() != null ? version.getPlaintextSizeBytes() : version.getSizeBytes())
                : 0L;
        return new DocumentResponse(
                doc.getId(),
                doc.getVaultId(),
                doc.getCategoryId(),
                doc.getDisplayName(),
                doc.getDescription(),
                doc.getDocumentType(),
                doc.getIssueDate(),
                doc.getExpiryDate(),
                doc.getStatus().name(),
                version != null ? version.getVersionNumber() : 1,
                version != null ? version.getOriginalFilename() : null,
                version != null ? version.getContentType() : null,
                resolvedSize,
                version != null && version.isEncrypted(),
                version != null ? version.getClientEncryptionAlgo() : null,
                version != null ? version.getWrappedDek() : null,
                version != null ? version.getIvBase64() : null,
                version != null ? version.getPlaintextSizeBytes() : null,
                doc.getCreatedAt(),
                doc.getUpdatedAt()
        );
    }
}
