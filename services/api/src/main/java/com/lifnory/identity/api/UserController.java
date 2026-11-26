package com.lifnory.identity.api;

import com.lifnory.identity.application.AuthService;
import com.lifnory.identity.domain.User;
import com.lifnory.identity.dto.UserProfileResponse;
import com.lifnory.identity.dto.VerifyPasswordRequest;
import com.lifnory.identity.dto.VerifyPasswordResponse;
import com.lifnory.identity.infrastructure.UserRepository;
import com.lifnory.shared.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserRepository userRepository;
    private final AuthService authService;

    public UserController(UserRepository userRepository, AuthService authService) {
        this.userRepository = userRepository;
        this.authService = authService;
    }

    /**
     * Protected endpoint: Retrieves the authenticated user's profile and vault association.
     */
    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> getCurrentUser(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(401).build();
        }

        User user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        UserProfileResponse response = new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getPhoneE164(),
                user.getStatus().name(),
                user.isMfaEnabled(),
                principal.vaultId(),
                user.getCreatedAt()
        );

        return ResponseEntity.ok(response);
    }

    /**
     * Step-up authentication endpoint: verifies master password before sensitive document viewing.
     */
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
}
