package com.lifnory.circle.application;

import com.lifnory.circle.domain.EmergencyHandoverRequest;
import com.lifnory.circle.domain.HandoverStatus;
import com.lifnory.circle.domain.NomineeStatus;
import com.lifnory.circle.domain.TrustedNominee;
import com.lifnory.circle.dto.CreateNomineeRequest;
import com.lifnory.circle.dto.HandoverDocumentDto;
import com.lifnory.circle.dto.NomineeSummaryDto;
import com.lifnory.circle.dto.RequestHandoverPayload;
import com.lifnory.circle.infrastructure.EmergencyHandoverRequestRepository;
import com.lifnory.circle.infrastructure.TrustedNomineeRepository;
import com.lifnory.identity.application.EmailService;
import com.lifnory.identity.domain.User;
import com.lifnory.identity.infrastructure.UserRepository;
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

        owner = User.builder().id(ownerId).email("owner@lifnory.app").fullName("ManojRaj").passwordHash("hash").build();
        nomineeUser = User.builder().id(nomineeUserId).email("priya@lifnory.app").fullName("Priya").passwordHash("hash").build();
    }

    @Test
    void addNomineeRejectsSelfNomination() {
        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));

        CreateNomineeRequest req = new CreateNomineeRequest(
                "Self", "OWNER@lifnory.app", "Self", List.of(healthCatId), 48
        );

        assertThrows(BadRequestException.class, () -> circleService.addNominee(ownerId, vaultId, req));
    }

    @Test
    void addNomineeCreatesPendingLinkAndNotifiesEmail() {
        VaultCategory healthCat = new VaultCategory(vaultId, "Health & Medical", "health", "heart", true);
        healthCat.setId(healthCatId);

        when(userRepository.findById(ownerId)).thenReturn(Optional.of(owner));
        when(nomineeRepository.findByOwnerUserIdAndNomineeEmailIgnoreCaseAndStatusNot(ownerId, "priya@lifnory.app", NomineeStatus.REVOKED))
                .thenReturn(Optional.empty());
        when(categoryRepository.findByVaultIdOrderByIsSystemDescNameAsc(vaultId)).thenReturn(List.of(healthCat));
        when(userRepository.findByEmailActive("priya@lifnory.app")).thenReturn(Optional.of(nomineeUser));
        when(nomineeRepository.save(any(TrustedNominee.class))).thenAnswer(inv -> {
            TrustedNominee saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        NomineeSummaryDto result = circleService.addNominee(
                ownerId,
                vaultId,
                new CreateNomineeRequest("Priya", "priya@lifnory.app", "Spouse", List.of(healthCatId), 24)
        );

        assertEquals("PENDING", result.status());
        assertEquals(24, result.delayHours());
        assertEquals(List.of("Health & Medical"), result.allowedCategoryNames());
        verify(emailService, times(1)).sendSecurityAlertAsync(eq("priya@lifnory.app"), eq("Priya"), any(), any());
    }

    @Test
    void approveAndRejectRespectOwnerOwnershipAndUpdateStatus() {
        UUID linkId = UUID.randomUUID();
        UUID handoverId = UUID.randomUUID();
        TrustedNominee link = new TrustedNominee();
        link.setId(linkId);
        link.setOwnerUserId(ownerId);
        link.setNomineeEmail("priya@lifnory.app");
        link.setNomineeName("Priya");

        EmergencyHandoverRequest handover = new EmergencyHandoverRequest();
        handover.setId(handoverId);
        handover.setNomineeLinkId(linkId);
        handover.setOwnerUserId(ownerId);
        handover.setStatus(HandoverStatus.COUNTDOWN);
        handover.setReleaseAt(Instant.now().plus(24, ChronoUnit.HOURS));

        when(handoverRepository.findById(handoverId)).thenReturn(Optional.of(handover));
        when(nomineeRepository.findById(linkId)).thenReturn(Optional.of(link));

        circleService.approveHandover(ownerId, handoverId);
        assertEquals(HandoverStatus.APPROVED, handover.getStatus());

        circleService.rejectHandover(ownerId, handoverId);
        assertEquals(HandoverStatus.REVOKED, handover.getStatus());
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
