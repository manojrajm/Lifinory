package com.lifnory.sharing.application;

import com.lifnory.audit.application.AuditLogService;
import com.lifnory.audit.domain.AuditCategory;
import com.lifnory.identity.domain.User;
import com.lifnory.identity.infrastructure.UserRepository;
import com.lifnory.shared.exception.BadRequestException;
import com.lifnory.shared.exception.InvalidCredentialsException;
import com.lifnory.shared.storage.DownloadAuthorization;
import com.lifnory.shared.storage.ObjectStorage;
import com.lifnory.sharing.domain.DocumentShareLink;
import com.lifnory.sharing.domain.ShareLinkStatus;
import com.lifnory.sharing.dto.*;
import com.lifnory.sharing.infrastructure.DocumentShareLinkRepository;
import com.lifnory.vault.domain.Document;
import com.lifnory.vault.domain.DocumentStatus;
import com.lifnory.vault.domain.DocumentVersion;
import com.lifnory.vault.infrastructure.DocumentRepository;
import com.lifnory.vault.infrastructure.DocumentVersionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SharingService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final DocumentShareLinkRepository shareLinkRepository;
    private final DocumentRepository documentRepository;
    private final DocumentVersionRepository documentVersionRepository;
    private final UserRepository userRepository;
    private final ObjectStorage objectStorage;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    @Transactional
    public ShareLinkDto createShareLink(
            UUID ownerUserId,
            UUID vaultId,
            CreateShareLinkRequest request,
            String shareBaseUrl,
            String ipAddress
    ) {
        Document doc = documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(request.documentId(), vaultId)
                .orElseThrow(() -> new BadRequestException("Document not found in your vault."));

        if (doc.getStatus() != DocumentStatus.ACTIVE || doc.getCurrentVersionId() == null) {
            throw new BadRequestException("Only active verified documents can be shared.");
        }

        DocumentVersion version = documentVersionRepository.findById(doc.getCurrentVersionId())
                .orElseThrow(() -> new BadRequestException("Active document version not found."));
        if (version.isEncrypted()) {
            throw new BadRequestException(
                    "Zero-Knowledge encrypted documents cannot be opened in public browser links. Use 'Share File Copy' instead."
            );
        }

        DocumentShareLink link = new DocumentShareLink();
        link.setOwnerUserId(ownerUserId);
        link.setVaultId(vaultId);
        link.setDocumentId(doc.getId());
        link.setShareToken(generateToken());
        link.setRecipientLabel(request.recipientLabel().trim());
        link.setAllowDownload(request.allowDownload());
        if (request.pin() != null && !request.pin().isBlank()) {
            link.setPinHash(passwordEncoder.encode(request.pin().trim()));
        }
        if (request.singleView()) {
            link.setMaxViews(1);
        }
        link.setStatus(ShareLinkStatus.ACTIVE);
        link.setExpiresAt(Instant.now().plus(request.expiryHours(), ChronoUnit.HOURS));
        link.setCreatedAt(Instant.now());

        link = shareLinkRepository.save(link);

        auditLogService.record(
                ownerUserId,
                AuditCategory.SHARE,
                "SHARE_CREATED",
                String.format("Created %sh %s share link for %s",
                        request.expiryHours(),
                        request.allowDownload() ? "downloadable" : "view-only",
                        doc.getDisplayName()),
                link.getRecipientLabel(),
                link.getId(),
                ipAddress
        );

        return toDto(link, doc, version, shareBaseUrl);
    }

    @Transactional(readOnly = true)
    public List<ShareLinkDto> listMyShares(UUID ownerUserId, String shareBaseUrl) {
        List<DocumentShareLink> links = shareLinkRepository.findByOwnerUserIdOrderByCreatedAtDesc(ownerUserId);
        if (links.isEmpty()) {
            return List.of();
        }

        List<UUID> docIds = links.stream().map(DocumentShareLink::getDocumentId).distinct().toList();
        Map<UUID, Document> docMap = documentRepository.findAllById(docIds).stream()
                .collect(Collectors.toMap(Document::getId, Function.identity()));

        List<UUID> versionIds = docMap.values().stream()
                .map(Document::getCurrentVersionId)
                .filter(id -> id != null)
                .distinct()
                .toList();
        Map<UUID, DocumentVersion> versionMap = documentVersionRepository.findAllById(versionIds).stream()
                .collect(Collectors.toMap(DocumentVersion::getId, Function.identity()));

        return links.stream()
                .map(link -> {
                    Document doc = docMap.get(link.getDocumentId());
                    DocumentVersion version = doc != null && doc.getCurrentVersionId() != null
                            ? versionMap.get(doc.getCurrentVersionId())
                            : null;
                    return toDto(link, doc, version, shareBaseUrl);
                })
                .toList();
    }

    @Transactional
    public ShareLinkDto revokeShareLink(UUID ownerUserId, UUID shareId, String shareBaseUrl, String ipAddress) {
        DocumentShareLink link = shareLinkRepository.findByIdAndOwnerUserId(shareId, ownerUserId)
                .orElseThrow(() -> new BadRequestException("Share link not found."));

        if (link.getStatus() != ShareLinkStatus.REVOKED) {
            link.setStatus(ShareLinkStatus.REVOKED);
            link.setRevokedAt(Instant.now());
            link = shareLinkRepository.save(link);
        }

        Document doc = documentRepository.findById(link.getDocumentId()).orElse(null);
        DocumentVersion version = doc != null && doc.getCurrentVersionId() != null
                ? documentVersionRepository.findById(doc.getCurrentVersionId()).orElse(null)
                : null;

        auditLogService.record(
                ownerUserId,
                AuditCategory.SHARE,
                "SHARE_REVOKED",
                String.format("Revoked share link for %s",
                        doc != null ? doc.getDisplayName() : "document"),
                link.getRecipientLabel(),
                link.getId(),
                ipAddress
        );

        return toDto(link, doc, version, shareBaseUrl);
    }

    @Transactional(readOnly = true)
    public PublicShareMetaResponse getPublicMetadata(String shareToken) {
        DocumentShareLink link = shareLinkRepository.findByShareToken(shareToken)
                .orElseThrow(() -> new BadRequestException("Share link not found."));

        Document doc = documentRepository.findById(link.getDocumentId()).orElse(null);
        if (doc == null || doc.getDeletedAt() != null || doc.getStatus() != DocumentStatus.ACTIVE) {
            return new PublicShareMetaResponse(
                    link.getShareToken(),
                    "LiFNORY User",
                    "Unavailable Document",
                    "application/octet-stream",
                    0L,
                    link.getRecipientLabel(),
                    false,
                    false,
                    0,
                    "REVOKED",
                    link.getExpiresAt()
            );
        }

        DocumentVersion version = doc.getCurrentVersionId() != null
                ? documentVersionRepository.findById(doc.getCurrentVersionId()).orElse(null)
                : null;

        String ownerName = userRepository.findById(link.getOwnerUserId())
                .map(User::getFullName)
                .orElse("Vault Owner");

        String effectiveStatus = computeEffectiveStatus(link);
        Integer remainingViews = link.getMaxViews() != null
                ? Math.max(0, link.getMaxViews() - link.getViewCount())
                : null;

        return new PublicShareMetaResponse(
                link.getShareToken(),
                ownerName,
                doc.getDisplayName(),
                version != null ? version.getContentType() : "application/octet-stream",
                version != null ? version.getSizeBytes() : 0L,
                link.getRecipientLabel(),
                link.isAllowDownload(),
                link.getPinHash() != null,
                remainingViews,
                effectiveStatus,
                link.getExpiresAt()
        );
    }

    @Transactional
    public PublicShareAccessResponse unlockPublicShare(
            String shareToken,
            String pin,
            URI publicStorageEndpoint,
            String ipAddress
    ) {
        DocumentShareLink link = shareLinkRepository.findByShareToken(shareToken)
                .orElseThrow(() -> new BadRequestException("Share link not found."));

        String effectiveStatus = computeEffectiveStatus(link);
        if (!"ACTIVE".equals(effectiveStatus)) {
            throw new BadRequestException("Share link is " + effectiveStatus.toLowerCase() + ".");
        }

        Document doc = documentRepository.findById(link.getDocumentId())
                .filter(d -> d.getDeletedAt() == null && d.getStatus() == DocumentStatus.ACTIVE)
                .orElseThrow(() -> new BadRequestException("Shared document is no longer available."));

        if (link.getPinHash() != null) {
            if (pin == null || !passwordEncoder.matches(pin.trim(), link.getPinHash())) {
                auditLogService.record(
                        link.getOwnerUserId(),
                        AuditCategory.SHARE,
                        "SHARE_PIN_FAILED",
                        String.format("Incorrect PIN attempt on shared %s", doc.getDisplayName()),
                        link.getRecipientLabel(),
                        link.getId(),
                        ipAddress
                );
                throw new InvalidCredentialsException("Incorrect 4-8 digit PIN.");
            }
        }

        DocumentVersion version = doc.getCurrentVersionId() != null
                ? documentVersionRepository.findById(doc.getCurrentVersionId())
                        .orElseThrow(() -> new BadRequestException("Document binary missing."))
                : null;
        if (version == null) {
            throw new BadRequestException("Document binary missing.");
        }

        int updatedViews = link.getViewCount() + 1;
        link.setViewCount(updatedViews);
        link.setLastAccessedAt(Instant.now());
        if (link.getMaxViews() != null && updatedViews >= link.getMaxViews()) {
            link.setStatus(ShareLinkStatus.EXHAUSTED);
        }
        shareLinkRepository.save(link);

        String ownerName = userRepository.findById(link.getOwnerUserId())
                .map(User::getFullName)
                .orElse("LiFNORY Owner");

        auditLogService.record(
                link.getOwnerUserId(),
                AuditCategory.SHARE,
                "SHARE_VIEWED",
                String.format("%s viewed %s (view #%d)", link.getRecipientLabel(), doc.getDisplayName(), updatedViews),
                link.getRecipientLabel(),
                link.getId(),
                ipAddress
        );

        DownloadAuthorization auth = objectStorage.createDownloadAuthorization(
                version.getObjectKey(),
                Duration.ofMinutes(5),
                publicStorageEndpoint
        );

        Integer remainingViews = link.getMaxViews() != null
                ? Math.max(0, link.getMaxViews() - updatedViews)
                : null;

        return new PublicShareAccessResponse(
                auth.downloadUrl().toString(),
                doc.getDisplayName(),
                version.getContentType(),
                link.isAllowDownload(),
                String.format("Shared by %s with %s • LiFNORY Secure Share", ownerName, link.getRecipientLabel()),
                remainingViews,
                auth.expiresAt()
        );
    }

    private String computeEffectiveStatus(DocumentShareLink link) {
        if (link.getStatus() == ShareLinkStatus.REVOKED) {
            return "REVOKED";
        }
        if (link.getStatus() == ShareLinkStatus.EXHAUSTED
                || (link.getMaxViews() != null && link.getViewCount() >= link.getMaxViews())) {
            return "EXHAUSTED";
        }
        if (Instant.now().isAfter(link.getExpiresAt())) {
            return "EXPIRED";
        }
        return "ACTIVE";
    }

    private ShareLinkDto toDto(
            DocumentShareLink link,
            Document doc,
            DocumentVersion version,
            String shareBaseUrl
    ) {
        String shareUrl = shareBaseUrl.endsWith("/")
                ? shareBaseUrl + "share/" + link.getShareToken()
                : shareBaseUrl + "/share/" + link.getShareToken();

        return new ShareLinkDto(
                link.getId(),
                link.getDocumentId(),
                doc != null ? doc.getDisplayName() : "Removed Document",
                doc != null ? doc.getDocumentType() : "DOCUMENT",
                version != null ? version.getContentType() : "application/octet-stream",
                link.getShareToken(),
                shareUrl,
                link.getRecipientLabel(),
                link.isAllowDownload(),
                link.getPinHash() != null,
                link.getMaxViews(),
                link.getViewCount(),
                computeEffectiveStatus(link),
                link.getExpiresAt(),
                link.getRevokedAt(),
                link.getLastAccessedAt(),
                link.getCreatedAt()
        );
    }

    private String generateToken() {
        byte[] bytes = new byte[18];
        SECURE_RANDOM.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }
}
