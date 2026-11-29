package com.lifnory.notification.api;

import com.lifnory.identity.dto.MessageResponse;
import com.lifnory.notification.application.NotificationService;
import com.lifnory.notification.dto.NotificationFeedResponse;
import com.lifnory.notification.dto.RegisterPushTokenRequest;
import com.lifnory.shared.security.UserPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @PostMapping("/push-token")
    public ResponseEntity<MessageResponse> registerPushToken(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody RegisterPushTokenRequest request
    ) {
        notificationService.registerPushToken(principal.userId(), request.expoPushToken(), request.platform());
        return ResponseEntity.ok(new MessageResponse("Push token registered."));
    }

    @DeleteMapping("/push-token")
    public ResponseEntity<MessageResponse> unregisterPushToken(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("token") String token
    ) {
        notificationService.unregisterPushToken(principal.userId(), token);
        return ResponseEntity.ok(new MessageResponse("Push token removed."));
    }

    @GetMapping
    public ResponseEntity<NotificationFeedResponse> listNotifications(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(notificationService.listNotifications(principal.userId()));
    }

    @PostMapping("/read-all")
    public ResponseEntity<MessageResponse> markAllRead(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        notificationService.markAllRead(principal.userId());
        return ResponseEntity.ok(new MessageResponse("All notifications marked as read."));
    }

    @PostMapping("/{notificationId}/read")
    public ResponseEntity<MessageResponse> markRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID notificationId
    ) {
        notificationService.markRead(principal.userId(), notificationId);
        return ResponseEntity.ok(new MessageResponse("Notification marked as read."));
    }
}
