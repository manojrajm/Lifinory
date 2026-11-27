package com.lifnory.sharing.application;

import com.lifnory.audit.application.AuditLogService;
import com.lifnory.identity.domain.User;
import com.lifnory.identity.infrastructure.UserRepository;
import com.lifnory.shared.exception.BadRequestException;
import com.lifnory.shared.exception.InvalidCredentialsException;
import com.lifnory.shared.storage.DownloadAuthorization;
import com.lifnory.shared.storage.ObjectStorage;
import com.lifnory.sharing.domain.DocumentShareLink;
import com.lifnory.sharing.domain.ShareLinkStatus;
import com.lifnory.sharing.dto.CreateShareLinkRequest;
import com.lifnory.sharing.dto.PublicShareAccessResponse;
import com.lifnory.sharing.dto.ShareLinkDto;
import com.lifnory.sharing.infrastructure.DocumentShareLinkRepository;
import com.lifnory.vault.domain.Document;
import com.lifnory.vault.domain.DocumentStatus;
import com.lifnory.vault.domain.DocumentVersion;
import com.lifnory.vault.infrastructure.DocumentRepository;
import com.lifnory.vault.infrastructure.DocumentVersionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.net.URI;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SharingServiceTest {

    @Mock private DocumentShareLinkRepository shareLinkRepository;
    @Mock private DocumentRepository documentRepository;
    @Mock private DocumentVersionRepository documentVersionRepository;
    @Mock private UserRepository userRepository;
    @Mock private ObjectStorage objectStorage;
    @Mock private AuditLogService auditLogService;

    private final PasswordEncoder passwordEncoder = PasswordEncoderFactories.createDelegatingPasswordEncoder();

    @InjectMocks
    private SharingService sharingService;

    private UUID ownerId;
    private UUID vaultId;
    private UUID docId;
    private UUID versionId;
    private Document activeDoc;
    private DocumentVersion version;
    private User owner;

    @BeforeEach
    void setUp() {
        sharingService = new SharingService(
                shareLinkRepository,
                documentRepository,
                documentVersionRepository,
                userRepository,
                objectStorage,
                passwordEncoder,
                auditLogService
        );

        ownerId = UUID.randomUUID();
        vaultId = UUID.randomUUID();
        docId = UUID.randomUUID();
        versionId = UUID.randomUUID();

        activeDoc = new Document(vaultId, UUID.randomUUID(), ownerId, "PAN Card", "PAN", "Tax ID");
        activeDoc.setId(docId);
        activeDoc.setStatus(DocumentStatus.ACTIVE);
        activeDoc.setCurrentVersionId(versionId);

        version = new DocumentVersion(docId, 1, "vault-objects/test/pan.pdf", "pan.pdf", "application/pdf", 12345L);
        version.setId(versionId);

        owner = User.builder().id(ownerId).fullName("ManojRaj").email("owner@lifnory.app").passwordHash("h").build();
    }

    @Test
    void createShareLinkBuildsUrlWithPinAndAuditLog() {
        when(documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(docId, vaultId)).thenReturn(Optional.of(activeDoc));
        when(documentVersionRepository.findById(versionId)).thenReturn(Optional.of(version));
        when(shareLinkRepository.save(any())).thenAnswer(inv -> {
            DocumentShareLink l = inv.getArgument(0);
            l.setId(UUID.randomUUID());
            return l;
        });

        CreateShareLinkRequest req = new CreateShareLinkRequest(docId, "HDFC Agent", 24, false, "4829", true);
        ShareLinkDto dto = sharingService.createShareLink(ownerId, vaultId, req, "http://192.168.1.5:8085", "127.0.0.1");

        assertTrue(dto.pinProtected());
        assertFalse(dto.allowDownload());
        assertEquals(1, dto.maxViews());
        assertTrue(dto.shareUrl().startsWith("http://192.168.1.5:8085/share/"));
        assertEquals("ACTIVE", dto.effectiveStatus());
        verify(auditLogService).record(eq(ownerId), any(), eq("SHARE_CREATED"), any(), eq("HDFC Agent"), any(), eq("127.0.0.1"));
    }

    @Test
    void unlockPublicShareRejectsWrongPinAndAcceptsSingleView() throws Exception {
        DocumentShareLink link = new DocumentShareLink();
        link.setId(UUID.randomUUID());
        link.setOwnerUserId(ownerId);
        link.setVaultId(vaultId);
        link.setDocumentId(docId);
        link.setShareToken("tok123");
        link.setRecipientLabel("Broker");
        link.setAllowDownload(false);
        link.setPinHash(passwordEncoder.encode("4829"));
        link.setMaxViews(1);
        link.setViewCount(0);
        link.setStatus(ShareLinkStatus.ACTIVE);
        link.setExpiresAt(Instant.now().plus(2, ChronoUnit.HOURS));

        when(shareLinkRepository.findByShareToken("tok123")).thenReturn(Optional.of(link));
        when(documentRepository.findById(docId)).thenReturn(Optional.of(activeDoc));

        assertThrows(InvalidCredentialsException.class, () ->
                sharingService.unlockPublicShare("tok123", "9999", null, "10.0.0.1")
        );

        when(documentVersionRepository.findById(versionId)).thenReturn(Optional.of(version));
        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));
        when(objectStorage.createDownloadAuthorization(any(), any(), any()))
                .thenReturn(new DownloadAuthorization(
                        version.getObjectKey(),
                        URI.create("http://127.0.0.1:9000/signed").toURL(),
                        Instant.now().plusSeconds(300)
                ));

        PublicShareAccessResponse access = sharingService.unlockPublicShare("tok123", "4829", null, "10.0.0.1");
        assertEquals("http://127.0.0.1:9000/signed", access.accessUrl());
        assertEquals(0, access.remainingViews());
        assertEquals(ShareLinkStatus.EXHAUSTED, link.getStatus());

        assertThrows(BadRequestException.class, () ->
                sharingService.unlockPublicShare("tok123", "4829", null, "10.0.0.1")
        );
    }

    @Test
    void revokeShareLinkBlocksFurtherAccess() {
        UUID shareId = UUID.randomUUID();
        DocumentShareLink link = new DocumentShareLink();
        link.setId(shareId);
        link.setOwnerUserId(ownerId);
        link.setVaultId(vaultId);
        link.setDocumentId(docId);
        link.setShareToken("revtok");
        link.setRecipientLabel("Agent");
        link.setStatus(ShareLinkStatus.ACTIVE);
        link.setExpiresAt(Instant.now().plus(24, ChronoUnit.HOURS));

        when(shareLinkRepository.findByIdAndOwnerUserId(shareId, ownerId)).thenReturn(Optional.of(link));
        when(shareLinkRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(documentRepository.findById(docId)).thenReturn(Optional.of(activeDoc));

        ShareLinkDto revoked = sharingService.revokeShareLink(ownerId, shareId, "http://localhost:8085", "127.0.0.1");
        assertEquals("REVOKED", revoked.effectiveStatus());

        when(shareLinkRepository.findByShareToken("revtok")).thenReturn(Optional.of(link));
        assertThrows(BadRequestException.class, () ->
                sharingService.unlockPublicShare("revtok", null, null, "127.0.0.1")
        );
    }
}
