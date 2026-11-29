package com.lifnory.vault.application;

import com.lifnory.audit.application.AuditLogService;
import com.lifnory.shared.storage.ObjectStorage;
import com.lifnory.shared.storage.UploadAuthorization;
import com.lifnory.vault.domain.Document;
import com.lifnory.vault.domain.DocumentVersion;
import com.lifnory.vault.dto.InitiateUploadRequest;
import com.lifnory.vault.dto.InitiateUploadResponse;
import com.lifnory.vault.infrastructure.DocumentRepository;
import com.lifnory.vault.infrastructure.DocumentVersionRepository;
import com.lifnory.vault.infrastructure.VaultCategoryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.net.URI;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DocumentServiceTest {

    @Mock private DocumentRepository documentRepository;
    @Mock private DocumentVersionRepository documentVersionRepository;
    @Mock private VaultCategoryRepository vaultCategoryRepository;
    @Mock private ObjectStorage objectStorage;
    @Mock private AuditLogService auditLogService;

    @InjectMocks
    private DocumentService documentService;

    @Test
    void initiateUploadPersistsClientE2eeMetadataAndPresignsCiphertextContentType() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID vaultId = UUID.randomUUID();
        UUID catId = UUID.randomUUID();

        when(documentRepository.save(any(Document.class))).thenAnswer(inv -> {
            Document d = inv.getArgument(0);
            d.setId(UUID.randomUUID());
            return d;
        });
        when(documentVersionRepository.save(any(DocumentVersion.class))).thenAnswer(inv -> {
            DocumentVersion v = inv.getArgument(0);
            v.setId(UUID.randomUUID());
            return v;
        });
        when(objectStorage.createUploadAuthorization(anyString(), eq("application/octet-stream"), eq(1040L), any()))
                .thenReturn(new UploadAuthorization(
                        "key",
                        URI.create("https://bucket.s3.ap-southeast-2.amazonaws.com/key").toURL(),
                        "PUT",
                        Map.of("Content-Type", "application/octet-stream"),
                        Instant.now().plusSeconds(900)
                ));

        InitiateUploadRequest req = new InitiateUploadRequest(
                "Passport 2034",
                "PASSPORT",
                null,
                catId,
                "passport.pdf",
                "application/pdf",
                1040L,
                null,
                null,
                true,
                "AES-256-GCM-V1",
                "v1:iv:dek",
                "base64iv==",
                1024L
        );

        InitiateUploadResponse res = documentService.initiateUpload(userId, vaultId, req, null);

        assertNotNull(res.documentId());
        ArgumentCaptor<DocumentVersion> versionCaptor = ArgumentCaptor.forClass(DocumentVersion.class);
        verify(documentVersionRepository).save(versionCaptor.capture());

        DocumentVersion saved = versionCaptor.getValue();
        assertTrue(saved.isEncrypted());
        assertEquals("AES-256-GCM-V1", saved.getClientEncryptionAlgo());
        assertEquals("v1:iv:dek", saved.getWrappedDek());
        assertEquals("base64iv==", saved.getIvBase64());
        assertEquals(1024L, saved.getPlaintextSizeBytes());
    }
}
