package com.lifnory.circle.application;

import com.lifnory.audit.application.AuditLogService;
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
import com.lifnory.shared.storage.ObjectStorage;
import com.lifnory.vault.domain.Document;
import com.lifnory.vault.domain.DocumentStatus;
import com.lifnory.vault.domain.VaultCategory;
import com.lifnory.vault.infrastructure.DocumentRepository;
import com.lifnory.vault.infrastructure.DocumentVersionRepository;
import com.lifnory.vault.infrastructure.VaultCategoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CircleServiceTest {

    @Mock private TrustedNomineeRepository nomineeRepository;
    @Mock private EmergencyHandoverRequestRepository handoverRepository;
    @Mock private UserRepository userRepository;
    @Mock private VaultCategoryRepository categoryRepository;
    @Mock private DocumentRepository documentRepository;
    @Mock private DocumentVersionRepository documentVersionRepository;
    @Mock private ObjectStorage objectStorage;
    @Mock private EmailService emailService;
    @Mock private AuditLogService auditLogService;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private CircleService circleService;

    private UUID ownerId;
    private UUID vaultId;
    private UUID nomineeUserId;
    private UUID healthCatId;
    private UUID identityCatId;
    private User owner;
    private User nomineeUser;

    @BeforeEach
    void setUp() {
        ownerId = UUID.randomUUID();
        vaultId = UUID.randomUUID();
        nomineeUserId = UUID.randomUUID();
        healthCatId = UUID.randomUUID();
        identityCatId = UUID.randomUUID();

        owner = User.builder().id(ownerId).email("owner@lifnory.app").fullName("ManojRaj").phoneE164("+919000011111").passwordHash("hash").build();
        nomineeUser = User.builder().id(nomineeUserId).email("priya@lifnory.app").fullName("Priya").phoneE164("+919876543210").passwordHash("hash").build();
    }

    @Test
    void addNomineeRejectsSelfNomination() {
        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));

        CreateNomineeRequest req = new CreateNomineeRequest(
                "Self", "OWNER@lifnory.app", null, null, "Self", List.of(healthCatId), 48
        );

        assertThrows(BadRequestException.class, () -> circleService.addNominee(ownerId, vaultId, req));
    }

    @Test
    void addNomineeSupportsPhoneOnlyContacts() {
        VaultCategory healthCat = new VaultCategory(vaultId, "Health & Medical", "health", "heart", true);
        healthCat.setId(healthCatId);

        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));
        when(nomineeRepository.findActiveByOwnerAndPhoneTail(ownerId, "9876543210")).thenReturn(Optional.empty());
        when(categoryRepository.findByVaultIdOrderByIsSystemDescNameAsc(vaultId)).thenReturn(List.of(healthCat));
        when(userRepository.findAllActive()).thenReturn(List.of(owner, nomineeUser));
        when(nomineeRepository.save(any(TrustedNominee.class))).thenAnswer(inv -> {
            TrustedNominee saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        NomineeSummaryDto result = circleService.addNominee(
                ownerId,
                vaultId,
                new CreateNomineeRequest("Priya", null, "+91 98765 43210", null, "Spouse", List.of(healthCatId), 24)
        );

        assertEquals("PENDING", result.status());
        assertTrue(result.linkedAccount());
        assertEquals("+919876543210", result.nomineePhoneE164());
        verify(emailService, never()).sendCircleNominationInviteAsync(any(), any(), any(), any(), any(), anyInt());
        verify(notificationService).notifyUser(
                eq(nomineeUserId),
                eq("NOMINEE_ADDED"),
                anyString(),
                contains("ManojRaj"),
                eq("/(tabs)/circle?tab=NOMINATIONS"),
                any()
        );
    }

    @Test
    void matchContactsMatchesByPhoneSha256WithoutExposingUnmatched() {
        when(userRepository.findAllActive()).thenReturn(List.of(owner, nomineeUser));
        String priyaPhoneHash = CircleService.sha256Hex("9876543210");
        String randomPhoneHash = CircleService.sha256Hex("1111122222");

        List<MatchedContactDto> matches = circleService.matchContacts(
                ownerId,
                new ContactMatchRequest(List.of(), List.of(priyaPhoneHash, randomPhoneHash))
        );

        assertEquals(1, matches.size());
        assertEquals(nomineeUserId, matches.get(0).userId());
        assertEquals("Priya", matches.get(0).fullName());
        assertEquals("PHONE", matches.get(0).kind());
    }

    @Test
    void approveAndRejectRespectOwnerOwnershipAndUpdateStatus() {
        UUID linkId = UUID.randomUUID();
        UUID handoverId = UUID.randomUUID();
        TrustedNominee link = new TrustedNominee();
        link.setId(linkId);
        link.setOwnerUserId(ownerId);
        link.setNomineeUserId(nomineeUserId);
        link.setNomineeEmail("priya@lifnory.app");
        link.setNomineeName("Priya");

        EmergencyHandoverRequest handover = new EmergencyHandoverRequest();
        handover.setId(handoverId);
        handover.setNomineeLinkId(linkId);
        handover.setOwnerUserId(ownerId);
        handover.setRequestedByUserId(nomineeUserId);
        handover.setStatus(HandoverStatus.COUNTDOWN);
        handover.setReleaseAt(Instant.now().plus(24, ChronoUnit.HOURS));

        when(handoverRepository.findById(handoverId)).thenReturn(Optional.of(handover));
        when(nomineeRepository.findById(linkId)).thenReturn(Optional.of(link));

        circleService.approveHandover(ownerId, handoverId);
        assertEquals(HandoverStatus.APPROVED, handover.getStatus());
        verify(notificationService).notifyUser(
                eq(nomineeUserId),
                eq("HANDOVER_APPROVED"),
                anyString(),
                anyString(),
                eq("/circle/handover/" + handoverId),
                eq(handoverId)
        );

        circleService.rejectHandover(ownerId, handoverId);
        assertEquals(HandoverStatus.REVOKED, handover.getStatus());
        verify(notificationService).notifyUser(
                eq(nomineeUserId),
                eq("HANDOVER_REJECTED"),
                anyString(),
                anyString(),
                eq("/(tabs)/circle?tab=NOMINATIONS"),
                eq(handoverId)
        );
    }

    @Test
    void requestEmergencyAccessNotifiesOwnerInAppAndPush() {
        UUID linkId = UUID.randomUUID();
        TrustedNominee link = new TrustedNominee();
        link.setId(linkId);
        link.setOwnerUserId(ownerId);
        link.setOwnerVaultId(vaultId);
        link.setNomineeUserId(nomineeUserId);
        link.setNomineeName("Priya");
        link.setRelationship("Spouse");
        link.setAllowedCategoryIdsCsv(healthCatId.toString());
        link.setDelayHours(24);
        link.setStatus(NomineeStatus.VERIFIED);

        when(handoverRepository.findByStatusAndReleaseAtLessThanEqual(eq(HandoverStatus.COUNTDOWN), any())).thenReturn(List.of());
        when(userRepository.findById(nomineeUserId)).thenReturn(Optional.of(nomineeUser));
        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));
        when(nomineeRepository.findById(linkId)).thenReturn(Optional.of(link));
        when(handoverRepository.findFirstByNomineeLinkIdAndStatusOrderByRequestedAtDesc(linkId, HandoverStatus.COUNTDOWN))
                .thenReturn(Optional.empty());
        when(handoverRepository.save(any(EmergencyHandoverRequest.class))).thenAnswer(inv -> {
            EmergencyHandoverRequest saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        circleService.requestEmergencyAccess(nomineeUserId, new RequestHandoverPayload(linkId, "Medical emergency"));

        verify(notificationService).notifyUser(
                eq(ownerId),
                eq("HANDOVER_REQUESTED"),
                anyString(),
                contains("Priya"),
                eq("/(tabs)/circle?tab=NOMINEES"),
                any()
        );
    }

    @Test
    void listHandoverDocumentsFiltersToAllowedCategoriesOnly() {
        UUID linkId = UUID.randomUUID();
        UUID handoverId = UUID.randomUUID();

        TrustedNominee link = new TrustedNominee();
        link.setId(linkId);
        link.setOwnerUserId(ownerId);
        link.setOwnerVaultId(vaultId);
        link.setNomineeUserId(nomineeUserId);
        link.setNomineeEmail("priya@lifnory.app");
        link.setAllowedCategoryIdsCsv(healthCatId.toString());
        link.setStatus(NomineeStatus.VERIFIED);

        EmergencyHandoverRequest handover = new EmergencyHandoverRequest();
        handover.setId(handoverId);
        handover.setNomineeLinkId(linkId);
        handover.setOwnerUserId(ownerId);
        handover.setStatus(HandoverStatus.APPROVED);

        VaultCategory healthCat = new VaultCategory(vaultId, "Health & Medical", "health", "heart", true);
        healthCat.setId(healthCatId);
        VaultCategory idCat = new VaultCategory(vaultId, "Personal & Identity", "identity", "id", true);
        idCat.setId(identityCatId);

        Document healthDoc = new Document(vaultId, healthCatId, ownerId, "Apollo Lab Report", "MEDICAL", null);
        healthDoc.setId(UUID.randomUUID());
        healthDoc.setStatus(DocumentStatus.ACTIVE);

        Document passportDoc = new Document(vaultId, identityCatId, ownerId, "Passport", "PASSPORT", null);
        passportDoc.setId(UUID.randomUUID());
        passportDoc.setStatus(DocumentStatus.ACTIVE);

        when(handoverRepository.findByStatusAndReleaseAtLessThanEqual(eq(HandoverStatus.COUNTDOWN), any())).thenReturn(List.of());
        when(userRepository.findById(nomineeUserId)).thenReturn(Optional.of(nomineeUser));
        when(handoverRepository.findById(handoverId)).thenReturn(Optional.of(handover));
        when(nomineeRepository.findById(linkId)).thenReturn(Optional.of(link));
        when(categoryRepository.findByVaultIdOrderByIsSystemDescNameAsc(vaultId)).thenReturn(List.of(healthCat, idCat));
        when(documentRepository.findByVaultIdAndStatusAndDeletedAtIsNullOrderByCreatedAtDesc(vaultId, DocumentStatus.ACTIVE))
                .thenReturn(List.of(healthDoc, passportDoc));

        List<HandoverDocumentDto> docs = circleService.listHandoverDocuments(nomineeUserId, handoverId);

        assertEquals(1, docs.size());
        assertEquals("Apollo Lab Report", docs.get(0).displayName());
    }
}
