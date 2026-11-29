package com.lifnory.circle.application;

import com.lifnory.audit.application.AuditLogService;
import com.lifnory.audit.domain.AuditCategory;
import com.lifnory.circle.domain.EmergencyHandoverRequest;
import com.lifnory.circle.domain.HandoverStatus;
import com.lifnory.circle.domain.NomineeStatus;
import com.lifnory.circle.domain.TrustedNominee;
import com.lifnory.circle.dto.*;
import com.lifnory.circle.infrastructure.EmergencyHandoverRequestRepository;
import com.lifnory.circle.infrastructure.TrustedNomineeRepository;
import com.lifnory.identity.application.EmailService;
import com.lifnory.identity.domain.User;
import com.lifnory.identity.infrastructure.UserRepository;
import com.lifnory.notification.application.NotificationService;
import com.lifnory.shared.exception.BadRequestException;
import com.lifnory.shared.storage.DownloadAuthorization;
import com.lifnory.shared.storage.ObjectStorage;
import com.lifnory.vault.domain.Document;
import com.lifnory.vault.domain.DocumentStatus;
import com.lifnory.vault.domain.DocumentVersion;
import com.lifnory.vault.domain.VaultCategory;
import com.lifnory.vault.infrastructure.DocumentRepository;
import com.lifnory.vault.infrastructure.DocumentVersionRepository;
import com.lifnory.vault.infrastructure.VaultCategoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class CircleService {

    private final TrustedNomineeRepository nomineeRepository;
    private final EmergencyHandoverRequestRepository handoverRepository;
    private final UserRepository userRepository;
    private final VaultCategoryRepository categoryRepository;
    private final DocumentRepository documentRepository;
    private final DocumentVersionRepository documentVersionRepository;
    private final ObjectStorage objectStorage;
    private final EmailService emailService;
    private final AuditLogService auditLogService;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public List<MatchedContactDto> matchContacts(UUID currentUserId, ContactMatchRequest request) {
        Set<String> emailHashes = normalizeHashSet(request != null ? request.emailHashes() : null);
        Set<String> phoneHashes = normalizeHashSet(request != null ? request.phoneHashes() : null);

        if (emailHashes.isEmpty() && phoneHashes.isEmpty()) {
            return List.of();
        }

        List<User> activeUsers = userRepository.findAllActive();
        List<MatchedContactDto> matches = new ArrayList<>();

        for (User u : activeUsers) {
            if (currentUserId.equals(u.getId())) continue;

            if (u.getEmail() != null && !emailHashes.isEmpty()) {
                String eHash = sha256Hex(u.getEmail().trim().toLowerCase());
                if (emailHashes.contains(eHash)) {
                    matches.add(new MatchedContactDto(
                            eHash,
                            "EMAIL",
                            u.getId(),
                            u.getFullName(),
                            maskEmail(u.getEmail()),
                            maskPhone(u.getPhoneE164())
                    ));
                }
            }

            String tail = extractPhoneTail(u.getPhoneE164());
            if (tail != null && !phoneHashes.isEmpty()) {
                String pHash = sha256Hex(tail);
                if (phoneHashes.contains(pHash)) {
                    matches.add(new MatchedContactDto(
                            pHash,
                            "PHONE",
                            u.getId(),
                            u.getFullName(),
                            maskEmail(u.getEmail()),
                            maskPhone(u.getPhoneE164())
                    ));
                }
            }
        }

        return matches;
    }

    @Transactional
    public CircleOverviewResponse getOverview(UUID currentUserId) {
        promoteDueCountdownRequests();

        User currentUser = userRepository.findById(currentUserId)
                .orElseThrow(() -> new BadRequestException("User account not found."));

        List<TrustedNominee> myNomineeEntities = nomineeRepository
                .findByOwnerUserIdAndStatusNotOrderByCreatedAtDesc(currentUserId, NomineeStatus.REVOKED);

        Map<UUID, String> ownerCatNames = loadCategoryNameMap(
                myNomineeEntities.isEmpty() ? null : myNomineeEntities.get(0).getOwnerVaultId()
        );

        List<NomineeSummaryDto> myNominees = myNomineeEntities.stream()
                .map(n -> {
                    EmergencyHandoverRequest latest = handoverRepository
                            .findFirstByNomineeLinkIdOrderByRequestedAtDesc(n.getId())
                            .orElse(null);
                    List<UUID> catIds = n.parsedAllowedCategoryIds();
                    List<String> catNames = resolveCategoryNames(catIds, ownerCatNames);
                    HandoverRequestDto latestDto = latest != null
                            ? mapHandoverDto(latest, n, currentUser.getFullName(), catNames)
                            : null;
                    return mapNomineeSummary(n, catIds, catNames, latestDto);
                })
                .toList();

        List<EmergencyHandoverRequest> activeRequests = handoverRepository
                .findByOwnerUserIdAndStatusOrderByRequestedAtDesc(currentUserId, HandoverStatus.COUNTDOWN);

        Map<UUID, TrustedNominee> nomineeById = myNomineeEntities.stream()
                .collect(Collectors.toMap(TrustedNominee::getId, n -> n));

        List<HandoverRequestDto> incomingAlerts = activeRequests.stream()
                .map(req -> {
                    TrustedNominee link = nomineeById.get(req.getNomineeLinkId());
                    if (link == null) {
                        link = nomineeRepository.findById(req.getNomineeLinkId()).orElse(null);
                    }
                    if (link == null) return null;
                    List<String> catNames = resolveCategoryNames(link.parsedAllowedCategoryIds(), ownerCatNames);
                    return mapHandoverDto(req, link, currentUser.getFullName(), catNames);
                })
                .filter(Objects::nonNull)
                .toList();

        String phoneTail = extractPhoneTail(currentUser.getPhoneE164());
        List<TrustedNominee> rawNominations = nomineeRepository
                .findNominationsForUser(currentUserId, currentUser.getEmail(), phoneTail);

        List<NominationItemDto> myNominations = rawNominations.stream()
                .map(n -> {
                    if (n.getNomineeUserId() == null) {
                        n.setNomineeUserId(currentUserId);
                        nomineeRepository.save(n);
                    }
                    User owner = userRepository.findById(n.getOwnerUserId()).orElse(null);
                    String ownerName = owner != null ? owner.getFullName() : "Vault Owner";
                    String ownerEmail = owner != null ? owner.getEmail() : "";
                    Map<UUID, String> catNamesMap = loadCategoryNameMap(n.getOwnerVaultId());
                    List<String> catNames = resolveCategoryNames(n.parsedAllowedCategoryIds(), catNamesMap);
                    EmergencyHandoverRequest latest = handoverRepository
                            .findFirstByNomineeLinkIdOrderByRequestedAtDesc(n.getId())
                            .orElse(null);
                    HandoverRequestDto latestDto = latest != null
                            ? mapHandoverDto(latest, n, ownerName, catNames)
                            : null;
                    return new NominationItemDto(
                            n.getId(),
                            ownerName,
                            ownerEmail,
                            n.getRelationship(),
                            n.getDelayHours(),
                            n.getStatus().name(),
                            catNames,
                            latestDto,
                            n.getCreatedAt()
                    );
                })
                .toList();

        int verifiedCount = (int) myNomineeEntities.stream()
                .filter(n -> n.getStatus() == NomineeStatus.VERIFIED)
                .count();

        return new CircleOverviewResponse(
                myNominees,
                incomingAlerts,
                myNominations,
                verifiedCount,
                incomingAlerts.size()
        );
    }

    @Transactional
    public NomineeSummaryDto addNominee(UUID ownerUserId, UUID ownerVaultId, CreateNomineeRequest request) {
        User owner = userRepository.findById(ownerUserId)
                .orElseThrow(() -> new BadRequestException("Owner account not found."));

        User matchedUser = null;
        if (request.nomineeUserId() != null) {
            if (ownerUserId.equals(request.nomineeUserId())) {
                throw new BadRequestException("You cannot nominate your own LiFNORY account.");
            }
            matchedUser = userRepository.findById(request.nomineeUserId()).orElse(null);
        }

        String normalizedEmail = request.nomineeEmail() != null && !request.nomineeEmail().isBlank()
                ? request.nomineeEmail().trim().toLowerCase()
                : (matchedUser != null ? matchedUser.getEmail().toLowerCase() : null);

        String normalizedPhone = normalizePhoneForStorage(request.nomineePhoneE164());
        if (normalizedPhone == null && matchedUser != null) {
            normalizedPhone = normalizePhoneForStorage(matchedUser.getPhoneE164());
        }

        if (normalizedEmail == null && normalizedPhone == null) {
            throw new BadRequestException("Provide either an email address or a phone number.");
        }

        if (normalizedEmail != null && owner.getEmail().equalsIgnoreCase(normalizedEmail)) {
            throw new BadRequestException("You cannot nominate your own email address.");
        }

        String ownerTail = extractPhoneTail(owner.getPhoneE164());
        String nomineeTail = extractPhoneTail(normalizedPhone);
        if (ownerTail != null && ownerTail.equals(nomineeTail)) {
            throw new BadRequestException("You cannot nominate your own phone number.");
        }

        if (normalizedEmail != null) {
            nomineeRepository.findByOwnerUserIdAndNomineeEmailIgnoreCaseAndStatusNot(
                    ownerUserId, normalizedEmail, NomineeStatus.REVOKED
            ).ifPresent(existing -> {
                throw new BadRequestException("This email is already in your Trusted Circle.");
            });
        }

        if (nomineeTail != null) {
            nomineeRepository.findActiveByOwnerAndPhoneTail(ownerUserId, nomineeTail)
                    .ifPresent(existing -> {
                        throw new BadRequestException("This phone contact is already in your Trusted Circle.");
                    });
        }

        int delayHours = normalizeDelayHours(request.delayHours());
        Map<UUID, String> catNamesMap = loadCategoryNameMap(ownerVaultId);
        List<UUID> validCatIds = request.allowedCategoryIds().stream()
                .distinct()
                .filter(catNamesMap::containsKey)
                .toList();

        if (validCatIds.isEmpty()) {
            throw new BadRequestException("Select at least one valid category from your vault.");
        }

        if (matchedUser == null && normalizedEmail != null) {
            matchedUser = userRepository.findByEmailActive(normalizedEmail).orElse(null);
        }
        if (matchedUser == null && nomineeTail != null) {
            matchedUser = userRepository.findAllActive().stream()
                    .filter(u -> nomineeTail.equals(extractPhoneTail(u.getPhoneE164())))
                    .findFirst()
                    .orElse(null);
        }

        TrustedNominee entity = new TrustedNominee();
        entity.setOwnerUserId(ownerUserId);
        entity.setOwnerVaultId(ownerVaultId);
        entity.setNomineeUserId(matchedUser != null ? matchedUser.getId() : null);
        entity.setNomineeEmail(normalizedEmail);
        entity.setNomineePhoneE164(normalizedPhone);
        entity.setNomineeName(request.nomineeName().trim());
        entity.setRelationship(request.relationship().trim());
        entity.setAllowedCategoryIdsCsv(validCatIds.stream().map(UUID::toString).collect(Collectors.joining(",")));
        entity.setDelayHours(delayHours);
        entity.setStatus(NomineeStatus.PENDING);
        entity.setInviteToken(UUID.randomUUID().toString().replace("-", ""));
        entity.setCreatedAt(Instant.now());
        entity.setUpdatedAt(Instant.now());

        TrustedNominee saved = nomineeRepository.save(entity);
        List<String> catNames = resolveCategoryNames(validCatIds, catNamesMap);
        auditLogService.record(
                ownerUserId,
                AuditCategory.CIRCLE,
                "NOMINEE_ADDED",
                "Added " + saved.getNomineeName() + " (" + saved.getRelationship() + ") to Trusted Circle",
                saved.getNomineeName(),
                saved.getId(),
                null
        );

        if (normalizedEmail != null) {
            emailService.sendCircleNominationInviteAsync(
                    normalizedEmail,
                    saved.getNomineeName(),
                    owner.getFullName(),
                    saved.getRelationship(),
                    catNames,
                    delayHours
            );
        }

        if (matchedUser != null) {
            notificationService.notifyUser(
                    matchedUser.getId(),
                    "NOMINEE_ADDED",
                    "Trusted Circle Invitation",
                    owner.getFullName() + " added you as a trusted nominee (" + saved.getRelationship() + ").",
                    "/(tabs)/circle?tab=NOMINATIONS",
                    saved.getId()
            );
        }

        return mapNomineeSummary(saved, validCatIds, catNames, null);
    }

    @Transactional
    public void updateNominee(UUID ownerUserId, UUID ownerVaultId, UUID nomineeId, UpdateNomineeRequest request) {
        TrustedNominee nominee = nomineeRepository.findByIdAndOwnerUserId(nomineeId, ownerUserId)
                .orElseThrow(() -> new BadRequestException("Nominee not found."));
        if (nominee.getStatus() == NomineeStatus.REVOKED) {
            throw new BadRequestException("Revoked nominees cannot be modified.");
        }

        Map<UUID, String> catNamesMap = loadCategoryNameMap(ownerVaultId);
        List<UUID> validCatIds = request.allowedCategoryIds().stream()
                .distinct()
                .filter(catNamesMap::containsKey)
                .toList();
        if (validCatIds.isEmpty()) {
            throw new BadRequestException("Select at least one valid vault category.");
        }

        if (request.relationship() != null && !request.relationship().isBlank()) {
            nominee.setRelationship(request.relationship().trim());
        }
        if (request.delayHours() != null) {
            nominee.setDelayHours(normalizeDelayHours(request.delayHours()));
        }
        nominee.setAllowedCategoryIdsCsv(validCatIds.stream().map(UUID::toString).collect(Collectors.joining(",")));
        nominee.setUpdatedAt(Instant.now());
        nomineeRepository.save(nominee);
    }

    @Transactional
    public void revokeNominee(UUID ownerUserId, UUID nomineeId) {
        TrustedNominee nominee = nomineeRepository.findByIdAndOwnerUserId(nomineeId, ownerUserId)
                .orElseThrow(() -> new BadRequestException("Nominee not found."));
        nominee.setStatus(NomineeStatus.REVOKED);
        nominee.setUpdatedAt(Instant.now());
        nomineeRepository.save(nominee);

        handoverRepository.findFirstByNomineeLinkIdAndStatusOrderByRequestedAtDesc(nomineeId, HandoverStatus.COUNTDOWN)
                .ifPresent(req -> {
                    req.setStatus(HandoverStatus.REVOKED);
                    req.setResolvedAt(Instant.now());
                    req.setResolvedByUserId(ownerUserId);
                    handoverRepository.save(req);
                });
        handoverRepository.findFirstByNomineeLinkIdAndStatusOrderByRequestedAtDesc(nomineeId, HandoverStatus.APPROVED)
                .ifPresent(req -> {
                    req.setStatus(HandoverStatus.REVOKED);
                    req.setResolvedAt(Instant.now());
                    req.setResolvedByUserId(ownerUserId);
                    handoverRepository.save(req);
                });
    }

    @Transactional
    public void acceptNomination(UUID userId, UUID nomineeId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BadRequestException("User not found."));
        TrustedNominee nominee = nomineeRepository.findById(nomineeId)
                .orElseThrow(() -> new BadRequestException("Nomination not found."));

        if (!matchesNomineeUser(user, nominee)) {
            throw new BadRequestException("You are not authorized to accept this nomination.");
        }
        if (nominee.getStatus() == NomineeStatus.REVOKED) {
            throw new BadRequestException("This nomination has been revoked.");
        }

        nominee.setNomineeUserId(userId);
        nominee.setStatus(NomineeStatus.VERIFIED);
        nominee.setUpdatedAt(Instant.now());
        nomineeRepository.save(nominee);

        notificationService.notifyUser(
                nominee.getOwnerUserId(),
                "NOMINATION_ACCEPTED",
                "Trusted Nominee Verified",
                user.getFullName() + " accepted your Trusted Circle invitation.",
                "/(tabs)/circle?tab=NOMINEES",
                nominee.getId()
        );
    }

    @Transactional
    public HandoverRequestDto requestEmergencyAccess(UUID requesterUserId, RequestHandoverPayload payload) {
        promoteDueCountdownRequests();

        User requester = userRepository.findById(requesterUserId)
                .orElseThrow(() -> new BadRequestException("Requester account not found."));
        TrustedNominee link = nomineeRepository.findById(payload.nomineeLinkId())
                .orElseThrow(() -> new BadRequestException("Nomination link not found."));

        if (!matchesNomineeUser(requester, link)) {
            throw new BadRequestException("You are not the designated nominee for this vault.");
        }
        if (link.getStatus() != NomineeStatus.VERIFIED) {
            throw new BadRequestException("Accept the Trusted Circle invitation before requesting emergency access.");
        }

        Optional<EmergencyHandoverRequest> existingCountdown = handoverRepository
                .findFirstByNomineeLinkIdAndStatusOrderByRequestedAtDesc(link.getId(), HandoverStatus.COUNTDOWN);
        if (existingCountdown.isPresent()) {
            throw new BadRequestException("An emergency handover countdown is already active.");
        }

        Instant now = Instant.now();
        Instant releaseAt = now.plus(link.getDelayHours(), ChronoUnit.HOURS);

        EmergencyHandoverRequest req = new EmergencyHandoverRequest();
        req.setNomineeLinkId(link.getId());
        req.setRequestedByUserId(requesterUserId);
        req.setOwnerUserId(link.getOwnerUserId());
        req.setReason(payload.reason().trim());
        req.setStatus(HandoverStatus.COUNTDOWN);
        req.setRequestedAt(now);
        req.setReleaseAt(releaseAt);
        EmergencyHandoverRequest saved = handoverRepository.save(req);

        User owner = userRepository.findById(link.getOwnerUserId()).orElse(null);
        Map<UUID, String> catNamesMap = loadCategoryNameMap(link.getOwnerVaultId());
        List<String> catNames = resolveCategoryNames(link.parsedAllowedCategoryIds(), catNamesMap);

        if (owner != null) {
            auditLogService.record(
                    owner.getId(),
                    AuditCategory.CIRCLE,
                    "HANDOVER_REQUESTED",
                    link.getNomineeName() + " requested emergency access (" + link.getDelayHours() + "h challenge)",
                    link.getNomineeName(),
                    saved.getId(),
                    null
            );
            emailService.sendEmergencyRequestedAlertAsync(
                    owner.getEmail(),
                    owner.getFullName(),
                    link.getNomineeName(),
                    link.getRelationship(),
                    catNames,
                    saved.getReason(),
                    link.getDelayHours()
            );
            notificationService.notifyUser(
                    owner.getId(),
                    "HANDOVER_REQUESTED",
                    "Emergency Handover Requested",
                    link.getNomineeName() + " requested emergency vault access (" + link.getDelayHours() + "h challenge).",
                    "/(tabs)/circle?tab=NOMINEES",
                    saved.getId()
            );
        }

        return mapHandoverDto(
                saved,
                link,
                owner != null ? owner.getFullName() : "Vault Owner",
                catNames
        );
    }

    @Transactional
    public void rejectHandover(UUID ownerUserId, UUID handoverId) {
        EmergencyHandoverRequest req = handoverRepository.findById(handoverId)
                .orElseThrow(() -> new BadRequestException("Handover request not found."));
        if (!ownerUserId.equals(req.getOwnerUserId())) {
            throw new BadRequestException("Only the vault owner can reject this request.");
        }

        HandoverStatus nextStatus = req.getStatus() == HandoverStatus.APPROVED
                ? HandoverStatus.REVOKED
                : HandoverStatus.REJECTED;
        req.setStatus(nextStatus);
        req.setResolvedAt(Instant.now());
        req.setResolvedByUserId(ownerUserId);
        handoverRepository.save(req);
        auditLogService.record(
                ownerUserId,
                AuditCategory.CIRCLE,
                "HANDOVER_REJECTED",
                "Owner denied & locked emergency handover request",
                null,
                req.getId(),
                null
        );

        nomineeRepository.findById(req.getNomineeLinkId())
                .ifPresent(link -> notifyNomineeDecision(link, req, false, false));
    }

    @Transactional
    public void approveHandover(UUID ownerUserId, UUID handoverId) {
        EmergencyHandoverRequest req = handoverRepository.findById(handoverId)
                .orElseThrow(() -> new BadRequestException("Handover request not found."));
        if (!ownerUserId.equals(req.getOwnerUserId())) {
            throw new BadRequestException("Only the vault owner can approve this request.");
        }
        if (req.getStatus() == HandoverStatus.REJECTED || req.getStatus() == HandoverStatus.REVOKED) {
            throw new BadRequestException("Closed handover requests cannot be approved.");
        }

        req.setStatus(HandoverStatus.APPROVED);
        req.setResolvedAt(Instant.now());
        req.setResolvedByUserId(ownerUserId);
        handoverRepository.save(req);
        auditLogService.record(
                ownerUserId,
                AuditCategory.CIRCLE,
                "HANDOVER_APPROVED",
                "Owner approved & unlocked emergency handover access",
                null,
                req.getId(),
                null
        );

        nomineeRepository.findById(req.getNomineeLinkId())
                .ifPresent(link -> notifyNomineeDecision(link, req, true, false));
    }

    @Transactional
    public List<HandoverDocumentDto> listHandoverDocuments(UUID requesterUserId, UUID handoverId) {
        AuthorizedHandoverContext ctx = authorizeReleasedHandover(requesterUserId, handoverId);
        Set<UUID> allowedCats = new HashSet<>(ctx.nominee().parsedAllowedCategoryIds());
        Map<UUID, String> catNamesMap = loadCategoryNameMap(ctx.nominee().getOwnerVaultId());

        List<Document> vaultDocs = documentRepository.findByVaultIdAndStatusAndDeletedAtIsNullOrderByCreatedAtDesc(
                ctx.nominee().getOwnerVaultId(), DocumentStatus.ACTIVE
        );

        return vaultDocs.stream()
                .filter(d -> d.getCategoryId() != null && allowedCats.contains(d.getCategoryId()))
                .map(d -> {
                    DocumentVersion version = d.getCurrentVersionId() != null
                            ? documentVersionRepository.findById(d.getCurrentVersionId()).orElse(null)
                            : null;
                    return new HandoverDocumentDto(
                            d.getId(),
                            d.getCategoryId(),
                            catNamesMap.getOrDefault(d.getCategoryId(), "Vault Category"),
                            d.getDisplayName(),
                            d.getDocumentType(),
                            d.getExpiryDate(),
                            version != null ? version.getSizeBytes() : 0L,
                            version != null ? version.getOriginalFilename() : null,
                            version != null ? version.getContentType() : null,
                            d.getCreatedAt()
                    );
                })
                .toList();
    }

    @Transactional
    public DownloadAuthorization getHandoverDocumentDownloadUrl(
            UUID requesterUserId,
            UUID handoverId,
            UUID documentId,
            URI publicEndpointOverride
    ) {
        AuthorizedHandoverContext ctx = authorizeReleasedHandover(requesterUserId, handoverId);
        Set<UUID> allowedCats = new HashSet<>(ctx.nominee().parsedAllowedCategoryIds());

        Document doc = documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(documentId, ctx.nominee().getOwnerVaultId())
                .orElseThrow(() -> new BadRequestException("Document not found."));
        if (doc.getCategoryId() == null || !allowedCats.contains(doc.getCategoryId())) {
            throw new BadRequestException("Access denied: this category is outside your nominee scope.");
        }
        if (doc.getCurrentVersionId() == null) {
            throw new BadRequestException("Document file version is not ready.");
        }

        DocumentVersion version = documentVersionRepository.findById(doc.getCurrentVersionId())
                .orElseThrow(() -> new BadRequestException("Document binary version not found."));

        return objectStorage.createDownloadAuthorization(version.getObjectKey(), Duration.ofMinutes(15), publicEndpointOverride);
    }

    @Transactional
    public int promoteDueCountdownRequests() {
        Instant now = Instant.now();
        List<EmergencyHandoverRequest> dueRequests = handoverRepository
                .findByStatusAndReleaseAtLessThanEqual(HandoverStatus.COUNTDOWN, now);

        for (EmergencyHandoverRequest req : dueRequests) {
            req.setStatus(HandoverStatus.APPROVED);
            req.setResolvedAt(now);
            handoverRepository.save(req);

            nomineeRepository.findById(req.getNomineeLinkId())
                    .ifPresent(link -> notifyNomineeDecision(link, req, true, true));
            log.info("Auto-released emergency handover {} after challenge delay elapsed", req.getId());
        }
        return dueRequests.size();
    }

    private AuthorizedHandoverContext authorizeReleasedHandover(UUID requesterUserId, UUID handoverId) {
        promoteDueCountdownRequests();

        User requester = userRepository.findById(requesterUserId)
                .orElseThrow(() -> new BadRequestException("User not found."));
        EmergencyHandoverRequest req = handoverRepository.findById(handoverId)
                .orElseThrow(() -> new BadRequestException("Handover request not found."));
        TrustedNominee nominee = nomineeRepository.findById(req.getNomineeLinkId())
                .orElseThrow(() -> new BadRequestException("Nominee link not found."));

        if (!matchesNomineeUser(requester, nominee) || nominee.getStatus() != NomineeStatus.VERIFIED) {
            throw new BadRequestException("Not authorized to access this emergency handover.");
        }
        if (req.getStatus() != HandoverStatus.APPROVED) {
            throw new BadRequestException("Emergency handover is not unlocked yet (status: " + req.getStatus() + ").");
        }

        return new AuthorizedHandoverContext(req, nominee);
    }

    private boolean matchesNomineeUser(User user, TrustedNominee nominee) {
        if (user.getId().equals(nominee.getNomineeUserId())) return true;
        if (nominee.getNomineeEmail() != null && user.getEmail().equalsIgnoreCase(nominee.getNomineeEmail())) {
            return true;
        }
        String userTail = extractPhoneTail(user.getPhoneE164());
        String nomineeTail = extractPhoneTail(nominee.getNomineePhoneE164());
        return userTail != null && userTail.equals(nomineeTail);
    }

    private NomineeSummaryDto mapNomineeSummary(
            TrustedNominee n,
            List<UUID> catIds,
            List<String> catNames,
            HandoverRequestDto latestDto
    ) {
        return new NomineeSummaryDto(
                n.getId(),
                n.getNomineeName(),
                n.getNomineeEmail(),
                n.getNomineePhoneE164(),
                n.getNomineeUserId() != null,
                n.getRelationship(),
                n.getDelayHours(),
                n.getStatus().name(),
                n.getInviteToken(),
                catIds,
                catNames,
                latestDto,
                n.getCreatedAt()
        );
    }

    private Map<UUID, String> loadCategoryNameMap(UUID vaultId) {
        if (vaultId == null) return Map.of();
        return categoryRepository.findByVaultIdOrderByIsSystemDescNameAsc(vaultId).stream()
                .collect(Collectors.toMap(VaultCategory::getId, VaultCategory::getName));
    }

    private List<String> resolveCategoryNames(List<UUID> catIds, Map<UUID, String> namesMap) {
        return catIds.stream()
                .map(id -> namesMap.getOrDefault(id, "Vault Category"))
                .toList();
    }

    private int normalizeDelayHours(Integer hours) {
        if (hours == null) return 48;
        if (hours == 24 || hours == 48 || hours == 72) return hours;
        throw new BadRequestException("Challenge delay must be 24, 48, or 72 hours.");
    }

    private HandoverRequestDto mapHandoverDto(
            EmergencyHandoverRequest req,
            TrustedNominee link,
            String ownerName,
            List<String> categoryNames
    ) {
        return new HandoverRequestDto(
                req.getId(),
                req.getNomineeLinkId(),
                link.getNomineeName(),
                link.getNomineeEmail() != null ? link.getNomineeEmail() : link.getNomineePhoneE164(),
                ownerName,
                req.getReason(),
                req.getStatus().name(),
                req.getRequestedAt(),
                req.getReleaseAt(),
                req.getResolvedAt(),
                categoryNames
        );
    }

    private void notifyNomineeDecision(
            TrustedNominee link,
            EmergencyHandoverRequest req,
            boolean approved,
            boolean autoReleased
    ) {
        String ownerName = userRepository.findById(req.getOwnerUserId())
                .map(User::getFullName)
                .orElse("Vault Owner");

        if (link.getNomineeEmail() != null) {
            List<String> catNames = link.getOwnerVaultId() != null
                    ? resolveCategoryNames(link.parsedAllowedCategoryIds(), loadCategoryNameMap(link.getOwnerVaultId()))
                    : List.of();
            emailService.sendEmergencyDecisionEmailAsync(
                    link.getNomineeEmail(),
                    link.getNomineeName(),
                    ownerName,
                    catNames,
                    approved,
                    autoReleased
            );
        }

        UUID targetNomineeUserId = link.getNomineeUserId() != null
                ? link.getNomineeUserId()
                : req.getRequestedByUserId();
        if (targetNomineeUserId != null) {
            String type = approved ? "HANDOVER_APPROVED" : "HANDOVER_REJECTED";
            String title = approved ? "Emergency Access Approved" : "Emergency Access Declined";
            String body = approved
                    ? (autoReleased
                        ? "Challenge delay elapsed — emergency vault access from " + ownerName + " is now unlocked."
                        : ownerName + " approved and unlocked your permitted vault documents.")
                    : ownerName + " declined your emergency handover request.";
            String route = approved
                    ? "/circle/handover/" + req.getId()
                    : "/(tabs)/circle?tab=NOMINATIONS";

            notificationService.notifyUser(
                    targetNomineeUserId,
                    type,
                    title,
                    body,
                    route,
                    req.getId()
            );
        }
    }

    private static Set<String> normalizeHashSet(List<String> hashes) {
        if (hashes == null || hashes.isEmpty()) return Set.of();
        return hashes.stream()
                .filter(Objects::nonNull)
                .map(h -> h.trim().toLowerCase())
                .filter(h -> h.length() == 64)
                .limit(1000)
                .collect(Collectors.toSet());
    }

    static String extractPhoneTail(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String digits = raw.replaceAll("[^0-9]", "");
        if (digits.length() < 10) return null;
        return digits.substring(digits.length() - 10);
    }

    private static String normalizePhoneForStorage(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String cleaned = raw.trim().replaceAll("[\\s\\-()]", "");
        if (cleaned.length() > 20) {
            cleaned = cleaned.substring(0, 20);
        }
        return cleaned.replaceAll("[^0-9+]", "").isEmpty() ? null : cleaned;
    }

    static String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] encoded = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(encoded.length * 2);
            for (byte b : encoded) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }

    private static String maskEmail(String email) {
        if (email == null || !email.contains("@")) return null;
        String[] parts = email.split("@", 2);
        String local = parts[0];
        if (local.length() <= 2) return local.charAt(0) + "***@" + parts[1];
        return local.charAt(0) + "***" + local.charAt(local.length() - 1) + "@" + parts[1];
    }

    private static String maskPhone(String phone) {
        String tail = extractPhoneTail(phone);
        if (tail == null) return null;
        return "******" + tail.substring(6);
    }

    private record AuthorizedHandoverContext(EmergencyHandoverRequest request, TrustedNominee nominee) {}
}
