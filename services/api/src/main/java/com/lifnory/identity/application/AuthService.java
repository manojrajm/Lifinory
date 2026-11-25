package com.lifnory.identity.application;

import com.lifnory.identity.domain.User;
import com.lifnory.identity.domain.UserStatus;
import com.lifnory.identity.dto.AuthResponse;
import com.lifnory.identity.dto.RegisterRequest;
import com.lifnory.identity.infrastructure.UserRepository;
import com.lifnory.shared.exception.EmailAlreadyExistsException;
import com.lifnory.vault.domain.Vault;
import com.lifnory.vault.infrastructure.VaultRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Core authentication application service.
 * Handles registration, password hashing, and atomic provisioning of the user's personal vault.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final VaultRepository vaultRepository;
    private final PasswordEncoder passwordEncoder;

    /**
     * Registers a new user and atomically provisions their initial personal vault.
     */
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        // 1. Enforce uniqueness: check if active user exists
        if (userRepository.existsByEmailActive(normalizedEmail)) {
            log.warn("Registration rejected: email {} is already in use", normalizedEmail);
            throw new EmailAlreadyExistsException(normalizedEmail);
        }

        // 2. Hash password using adaptive crypto algorithm
        String hashedPassword = passwordEncoder.encode(request.getPassword());

        // 3. Persist User entity
        User user = User.builder()
                .email(normalizedEmail)
                .passwordHash(hashedPassword)
                .fullName(request.getFullName().trim())
                .phoneE164(request.getPhone() != null && !request.getPhone().isBlank() ? request.getPhone().trim() : null)
                .status(UserStatus.PENDING_VERIFICATION)
                .mfaEnabled(false)
                .build();

        User savedUser = userRepository.save(user);
        log.info("Registered new user with id: {}", savedUser.getId());

        // 4. Atomically provision their initial personal vault in the same database transaction
        Vault vault = Vault.builder()
                .ownerUserId(savedUser.getId())
                .name(savedUser.getFullName() + "'s Vault")
                .build();

        Vault savedVault = vaultRepository.save(vault);
        log.info("Provisioned personal vault with id: {} for user: {}", savedVault.getId(), savedUser.getId());

        // 5. Construct response
        return AuthResponse.builder()
                .userId(savedUser.getId())
                .email(savedUser.getEmail())
                .fullName(savedUser.getFullName())
                .status(savedUser.getStatus())
                .vaultId(savedVault.getId())
                .message("Registration successful. Personal vault provisioned.")
                .build();
    }
}
