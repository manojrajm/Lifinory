package com.lifnory.identity.api;

import com.lifnory.identity.application.AuthService;
import com.lifnory.identity.application.SecurityRecoveryService;
import com.lifnory.identity.application.SessionService;
import com.lifnory.identity.domain.User;
import com.lifnory.identity.dto.*;
import com.lifnory.identity.infrastructure.UserRepository;
import com.lifnory.shared.exception.BadRequestException;
import com.lifnory.shared.security.UserPrincipal;
import com.lifnory.shared.storage.DownloadAuthorization;
import com.lifnory.shared.storage.ObjectStorage;
import com.lifnory.shared.storage.StoredObjectHead;
import com.lifnory.shared.storage.UploadAuthorization;
import com.lifnory.vault.infrastructure.DocumentRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private static final long STORAGE_QUOTA_BYTES = 5L * 1024 * 1024 * 1024; // 5 GB
    private static final Set<String> ALLOWED_AVATAR_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp"
    );

    private final UserRepository userRepository;
    private final DocumentRepository documentRepository;
    private final AuthService authService;
    private final SecurityRecoveryService securityRecoveryService;
    private final SessionService sessionService;
    private final ObjectStorage objectStorage;
    private final int storagePort;

    public UserController(
            UserRepository userRepository,
            DocumentRepository documentRepository,
            AuthService authService,
            SecurityRecoveryService securityRecoveryService,
            SessionService sessionService,
            ObjectStorage objectStorage,
            @Value("${storage.s3.endpoint:http://127.0.0.1:9000}") String storageEndpoint
    ) {
        this.userRepository = userRepository;
        this.documentRepository = documentRepository;
        this.authService = authService;
        this.securityRecoveryService = securityRecoveryService;
        this.sessionService = sessionService;
        this.objectStorage = objectStorage;
        int parsedPort = 9000;
        try {
            int p = URI.create(storageEndpoint).getPort();
            if (p > 0) parsedPort = p;
        } catch (Exception ignored) {}
        this.storagePort = parsedPort;
    }

    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> getCurrentUser(
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        User user = getActiveUser(principal);
        return ResponseEntity.ok(buildProfileResponse(user, principal, httpRequest));
    }

    @PatchMapping("/me")
    public ResponseEntity<UserProfileResponse> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateProfileRequest request,
            HttpServletRequest httpRequest
    ) {
        User user = getActiveUser(principal);
        user.setFullName(request.fullName().trim());
        String phone = request.phoneE164() != null ? request.phoneE164().trim() : null;
        user.setPhoneE164(phone != null && !phone.isBlank() ? phone : null);
        userRepository.save(user);
        return ResponseEntity.ok(buildProfileResponse(user, principal, httpRequest));
    }

    @PostMapping("/me/verify-password")
    public ResponseEntity<VerifyPasswordResponse> verifyPassword(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody VerifyPasswordRequest request
    ) {
        if (principal == null) {
            return ResponseEntity.status(401).build();
        }
        boolean verified = authService.verifyPassword(principal.userId(), request.password());
        return ResponseEntity.ok(new VerifyPasswordResponse(verified));
    }

    @PostMapping("/me/change-password")
    public ResponseEntity<MessageResponse> changePassword(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        securityRecoveryService.changePassword(
                principal.userId(),
                principal.sessionId(),
                request.currentPassword(),
                request.newPassword()
        );
        return ResponseEntity.ok(new MessageResponse("Master password updated successfully."));
    }

    @PostMapping("/me/recovery-key/generate")
    public ResponseEntity<RecoveryKeyResponse> generateRecoveryKey(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody GenerateRecoveryKeyRequest request
    ) {
        return ResponseEntity.ok(
                securityRecoveryService.generateRecoveryKey(principal.userId(), request.currentPassword())
        );
    }

    @PostMapping("/me/avatar/upload-url")
    public ResponseEntity<UploadAuthorization> createAvatarUploadUrl(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AvatarUploadUrlRequest request,
            HttpServletRequest httpRequest
    ) {
        String normalizedType = request.contentType().trim().toLowerCase();
        if (!ALLOWED_AVATAR_TYPES.contains(normalizedType)) {
            throw new BadRequestException("Unsupported avatar image format. Use JPEG, PNG, or WebP.");
        }

        String ext = switch (normalizedType) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> "jpg";
        };
        String objectKey = String.format("avatars/%s/avatar_%s.%s", principal.userId(), UUID.randomUUID(), ext);

        UploadAuthorization auth = objectStorage.createUploadAuthorization(
                objectKey,
                normalizedType,
                request.sizeBytes(),
                resolveClientStorageEndpoint(httpRequest)
        );
        return ResponseEntity.ok(auth);
    }

    @PostMapping("/me/avatar/confirm")
    public ResponseEntity<UserProfileResponse> confirmAvatarUpload(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AvatarConfirmRequest request,
            HttpServletRequest httpRequest
    ) {
        User user = getActiveUser(principal);
        String expectedPrefix = "avatars/" + principal.userId() + "/";
        if (!request.objectKey().startsWith(expectedPrefix)) {
            throw new BadRequestException("Invalid avatar object key.");
        }

        StoredObjectHead head;
        try {
            head = objectStorage.head(request.objectKey());
        } catch (Exception e) {
            throw new BadRequestException("Uploaded avatar could not be found in storage.");
        }
        if (head == null || head.contentLength() <= 0 || head.contentLength() > 2_097_152L) {
            throw new BadRequestException("Uploaded avatar size is invalid or exceeds 2 MB.");
        }

        String previousKey = user.getAvatarObjectKey();
        user.setAvatarObjectKey(request.objectKey());
        user.setAvatarUpdatedAt(Instant.now());
        userRepository.save(user);

        if (previousKey != null && !previousKey.equals(request.objectKey())) {
            try {
                objectStorage.delete(previousKey);
            } catch (Exception ignored) {}
        }

        return ResponseEntity.ok(buildProfileResponse(user, principal, httpRequest));
    }

    @DeleteMapping("/me/avatar")
    public ResponseEntity<UserProfileResponse> removeAvatar(
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        User user = getActiveUser(principal);
        String previousKey = user.getAvatarObjectKey();
        user.setAvatarObjectKey(null);
        user.setAvatarUpdatedAt(Instant.now());
        userRepository.save(user);

        if (previousKey != null) {
            try {
                objectStorage.delete(previousKey);
            } catch (Exception ignored) {}
        }

        return ResponseEntity.ok(buildProfileResponse(user, principal, httpRequest));
    }

    @GetMapping("/me/sessions")
    public ResponseEntity<List<UserSessionResponse>> listSessions(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(sessionService.listActiveSessions(principal.userId(), principal.sessionId()));
    }

    @DeleteMapping("/me/sessions/other")
    public ResponseEntity<MessageResponse> revokeOtherSessions(@AuthenticationPrincipal UserPrincipal principal) {
        sessionService.revokeOtherSessions(principal.userId(), principal.sessionId());
        return ResponseEntity.ok(new MessageResponse("All other sessions have been signed out."));
    }

    @DeleteMapping("/me/sessions/{sessionId}")
    public ResponseEntity<MessageResponse> revokeSession(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID sessionId
    ) {
        sessionService.revokeSession(principal.userId(), sessionId);
        return ResponseEntity.ok(new MessageResponse("Session revoked."));
    }

    private User getActiveUser(UserPrincipal principal) {
        if (principal == null) {
            throw new BadRequestException("Authentication required.");
        }
        return userRepository.findById(principal.userId())
                .orElseThrow(() -> new BadRequestException("User not found."));
    }

    private UserProfileResponse buildProfileResponse(User user, UserPrincipal principal, HttpServletRequest httpRequest) {
        String avatarUrl = null;
        if (user.getAvatarObjectKey() != null && !user.getAvatarObjectKey().isBlank()) {
            try {
                DownloadAuthorization dl = objectStorage.createDownloadAuthorization(
                        user.getAvatarObjectKey(),
                        Duration.ofHours(2),
                        resolveClientStorageEndpoint(httpRequest)
                );
                avatarUrl = dl.downloadUrl() != null ? dl.downloadUrl().toString() : null;
            } catch (Exception ignored) {}
        }

        long storageUsed = principal.vaultId() != null
                ? documentRepository.sumActiveStorageBytesByVaultId(principal.vaultId())
                : 0L;
        long activeSessions = sessionService.countActiveSessions(user.getId());

        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getPhoneE164(),
                user.getStatus().name(),
                user.isMfaEnabled(),
                user.getMfaEnabledAt(),
                principal.vaultId(),
                user.getCreatedAt(),
                avatarUrl,
                user.getAvatarObjectKey() != null && !user.getAvatarObjectKey().isBlank(),
                user.getRecoveryKeyHash() != null && !user.getRecoveryKeyHash().isBlank(),
                user.getRecoveryKeyHint(),
                user.getRecoveryKeyCreatedAt(),
                user.getPasswordUpdatedAt(),
                storageUsed,
                STORAGE_QUOTA_BYTES,
                activeSessions
        );
    }

    private URI resolveClientStorageEndpoint(HttpServletRequest httpRequest) {
        if (httpRequest == null) return null;
        String host = httpRequest.getServerName();
        if (host == null || host.isBlank()) return null;
        return URI.create(String.format("http://%s:%d", host, storagePort));
    }
}
