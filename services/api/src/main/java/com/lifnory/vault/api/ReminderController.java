package com.lifnory.vault.api;

import com.lifnory.identity.dto.MessageResponse;
import com.lifnory.shared.security.UserPrincipal;
import com.lifnory.vault.application.ReminderService;
import com.lifnory.vault.domain.VaultReminder;
import com.lifnory.vault.dto.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reminders")
@RequiredArgsConstructor
public class ReminderController {

    private final ReminderService reminderService;

    @GetMapping("/feed")
    public ResponseEntity<ReminderFeedResponse> getFeed(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(reminderService.getReminderFeed(principal.userId(), principal.vaultId()));
    }

    @PostMapping
    public ResponseEntity<Map<String, UUID>> createReminder(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateReminderRequest request
    ) {
        VaultReminder created = reminderService.createReminder(principal.userId(), principal.vaultId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("id", created.getId()));
    }

    @PatchMapping("/{reminderId}")
    public ResponseEntity<MessageResponse> updateReminder(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID reminderId,
            @Valid @RequestBody UpdateReminderRequest request
    ) {
        reminderService.updateReminder(principal.userId(), principal.vaultId(), reminderId, request);
        return ResponseEntity.ok(new MessageResponse("Reminder updated."));
    }

    @PostMapping("/{reminderId}/complete")
    public ResponseEntity<MessageResponse> completeReminder(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID reminderId
    ) {
        reminderService.completeCustomReminder(principal.userId(), principal.vaultId(), reminderId);
        return ResponseEntity.ok(new MessageResponse("Reminder updated."));
    }

    @PostMapping("/{reminderId}/snooze")
    public ResponseEntity<MessageResponse> snoozeReminder(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID reminderId,
            @Valid @RequestBody SnoozeReminderRequest request
    ) {
        reminderService.snoozeCustomReminder(principal.userId(), principal.vaultId(), reminderId, request.days());
        return ResponseEntity.ok(new MessageResponse("Reminder snoozed."));
    }

    @DeleteMapping("/{reminderId}")
    public ResponseEntity<Void> deleteReminder(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID reminderId
    ) {
        reminderService.deleteCustomReminder(principal.userId(), principal.vaultId(), reminderId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/documents/{documentId}/snooze")
    public ResponseEntity<MessageResponse> snoozeDocumentReminder(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID documentId,
            @Valid @RequestBody SnoozeReminderRequest request
    ) {
        reminderService.snoozeDocumentReminder(principal.userId(), principal.vaultId(), documentId, request.days());
        return ResponseEntity.ok(new MessageResponse("Document alert snoozed."));
    }

    @PostMapping("/documents/{documentId}/renew")
    public ResponseEntity<MessageResponse> renewDocumentExpiry(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID documentId,
            @Valid @RequestBody RenewDocumentExpiryRequest request
    ) {
        reminderService.renewDocumentExpiry(principal.userId(), principal.vaultId(), documentId, request.newExpiryDate());
        return ResponseEntity.ok(new MessageResponse("Document expiry date renewed."));
    }
}
