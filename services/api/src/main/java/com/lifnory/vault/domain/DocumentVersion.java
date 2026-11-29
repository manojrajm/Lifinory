package com.lifnory.vault.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "document_versions")
@Getter
@Setter
@NoArgsConstructor
public class DocumentVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @Column(name = "document_id", nullable = false)
    private UUID documentId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber = 1;

    @Column(name = "object_key", nullable = false, unique = true)
    private String objectKey;

    @Column(name = "original_filename")
    private String originalFilename;

    @Column(name = "content_type", length = 120)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(name = "checksum_sha256", length = 64)
    private String checksumSha256;

    @Column(name = "encryption_algorithm", length = 40)
    private String encryptionAlgorithm = "AES-256-GCM";

    @Column(name = "is_encrypted", nullable = false)
    private boolean encrypted = false;

    @Column(name = "client_encryption_algo", length = 40)
    private String clientEncryptionAlgo;

    @Column(name = "wrapped_dek", columnDefinition = "TEXT")
    private String wrappedDek;

    @Column(name = "iv_base64", length = 64)
    private String ivBase64;

    @Column(name = "plaintext_size_bytes")
    private Long plaintextSizeBytes;

    @Enumerated(EnumType.STRING)
    @Column(name = "upload_status", nullable = false, length = 20)
    private VersionUploadStatus uploadStatus = VersionUploadStatus.PENDING;

    @Column(name = "uploaded_at")
    private Instant uploadedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public DocumentVersion(UUID documentId, int versionNumber, String objectKey, String originalFilename, String contentType, long sizeBytes) {
        this.documentId = documentId;
        this.versionNumber = versionNumber;
        this.objectKey = objectKey;
        this.originalFilename = originalFilename;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
        this.uploadStatus = VersionUploadStatus.PENDING;
        this.createdAt = Instant.now();
    }
}
