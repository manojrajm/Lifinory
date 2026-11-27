package com.lifnory.circle.api;

import com.lifnory.circle.application.CircleService;
import com.lifnory.circle.dto.*;
import com.lifnory.identity.dto.MessageResponse;
import com.lifnory.shared.security.UserPrincipal;
import com.lifnory.shared.storage.DownloadAuthorization;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/circle")
public class CircleController {

    private final CircleService circleService;
    private final int storagePort;

    public CircleController(
            CircleService circleService,
            @Value("${storage.s3.endpoint:http://127.0.0.1:9000}") String storageEndpoint
    ) {
        this.circleService = circleService;
        int parsedPort = 9000;
        try {
            int p = URI.create(storageEndpoint).getPort();
            if (p > 0) parsedPort = p;
        } catch (Exception ignored) {}
        this.storagePort = parsedPort;
    }

    private URI resolveClientStorageEndpoint(HttpServletRequest httpRequest) {
        if (httpRequest == null) return null;
        String host = httpRequest.getServerName();
        if (host == null || host.isBlank()) return null;
        return URI.create(String.format("http://%s:%d", host, storagePort));
    }

    @GetMapping("/overview")
    public ResponseEntity<CircleOverviewResponse> getOverview(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(circleService.getOverview(principal.userId()));
    }

    @PostMapping("/contacts/match")
    public ResponseEntity<List<MatchedContactDto>> matchContacts(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody ContactMatchRequest request
    ) {
        return ResponseEntity.ok(circleService.matchContacts(principal.userId(), request));
    }

    @PostMapping("/nominees")
    public ResponseEntity<NomineeSummaryDto> addNominee(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateNomineeRequest request
    ) {
        NomineeSummaryDto created = circleService.addNominee(principal.userId(), principal.vaultId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/nominees/{nomineeId}")
    public ResponseEntity<MessageResponse> updateNominee(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID nomineeId,
            @Valid @RequestBody UpdateNomineeRequest request
    ) {
        circleService.updateNominee(principal.userId(), principal.vaultId(), nomineeId, request);
        return ResponseEntity.ok(new MessageResponse("Trusted nominee updated."));
    }

    @DeleteMapping("/nominees/{nomineeId}")
    public ResponseEntity<Void> revokeNominee(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID nomineeId
    ) {
        circleService.revokeNominee(principal.userId(), nomineeId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/nominations/{nomineeId}/accept")
    public ResponseEntity<MessageResponse> acceptNomination(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID nomineeId
    ) {
        circleService.acceptNomination(principal.userId(), nomineeId);
        return ResponseEntity.ok(new MessageResponse("Trusted Circle nomination accepted."));
    }

    @PostMapping("/handovers/request")
    public ResponseEntity<HandoverRequestDto> requestEmergencyAccess(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody RequestHandoverPayload payload
    ) {
        HandoverRequestDto created = circleService.requestEmergencyAccess(principal.userId(), payload);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/handovers/{handoverId}/reject")
    public ResponseEntity<MessageResponse> rejectHandover(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID handoverId
    ) {
        circleService.rejectHandover(principal.userId(), handoverId);
        return ResponseEntity.ok(new MessageResponse("Emergency handover rejected and vault locked."));
    }

    @PostMapping("/handovers/{handoverId}/approve")
    public ResponseEntity<MessageResponse> approveHandover(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID handoverId
    ) {
        circleService.approveHandover(principal.userId(), handoverId);
        return ResponseEntity.ok(new MessageResponse("Emergency handover granted."));
    }

    @GetMapping("/handovers/{handoverId}/documents")
    public ResponseEntity<List<HandoverDocumentDto>> listHandoverDocuments(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID handoverId
    ) {
        return ResponseEntity.ok(circleService.listHandoverDocuments(principal.userId(), handoverId));
    }

    @GetMapping("/handovers/{handoverId}/documents/{documentId}/download-url")
    public ResponseEntity<DownloadAuthorization> getHandoverDocumentDownloadUrl(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID handoverId,
            @PathVariable UUID documentId,
            HttpServletRequest httpRequest
    ) {
        DownloadAuthorization auth = circleService.getHandoverDocumentDownloadUrl(
                principal.userId(),
                handoverId,
                documentId,
                resolveClientStorageEndpoint(httpRequest)
        );
        return ResponseEntity.ok(auth);
    }
}
