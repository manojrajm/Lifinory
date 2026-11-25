package com.lifnory.identity.api;

import com.lifnory.identity.domain.User;
import com.lifnory.identity.dto.UserProfileResponse;
import com.lifnory.identity.infrastructure.UserRepository;
import com.lifnory.shared.security.UserPrincipal;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserRepository userRepository;

    public UserController(UserRepository userRepository) {
        this.userRepository = userRepository;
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
}
