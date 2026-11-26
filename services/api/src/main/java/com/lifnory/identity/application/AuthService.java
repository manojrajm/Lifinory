package com.lifnory.identity.application;

import com.lifnory.identity.domain.User;
import com.lifnory.identity.domain.UserStatus;
import com.lifnory.identity.dto.AuthResponse;
import com.lifnory.identity.dto.LoginRequest;
import com.lifnory.identity.dto.LoginResponse;
import com.lifnory.identity.dto.RegisterRequest;
import com.lifnory.identity.infrastructure.UserRepository;
import com.lifnory.shared.exception.EmailAlreadyExistsException;
import com.lifnory.shared.exception.InvalidCredentialsException;
import com.lifnory.shared.security.JwtService;
import com.lifnory.vault.domain.Vault;
import com.lifnory.vault.infrastructure.VaultRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Core authentication application service.
 * Handles registration, password hashing, login verification, and JWT generation.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final VaultRepository vaultRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    /**
     * Authenticates credentials and returns a cryptographically signed JWT.
     */
    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        // 1. Fetch user by email
        User user = userRepository.findByEmailActive(normalizedEmail)
                .orElseThrow(InvalidCredentialsException::new);

        // 2. Verify password with BCrypt/Argon2
        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            log.warn("Login failed: password mismatch for user: {}", normalizedEmail);
            throw new InvalidCredentialsException();
        }

        // 3. Find vault
        Vault vault = vaultRepository.findByOwnerUserId(user.getId())
                .orElse(null);

        UUID vaultId = vault != null ? vault.getId() : null;

        // 4. Generate signed JWT token
        String token = jwtService.generateToken(user.getId(), user.getEmail(), vaultId);
        log.info("User {} logged in successfully.", user.getEmail());

        return LoginResponse.builder()
                .accessToken(token)
                .tokenType("Bearer")
                .expiresIn(jwtService.getExpirationSeconds())
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .vaultId(vaultId)
                .build();
    }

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

    /**
     * Step-up authentication: verifies the currently signed-in user's master password
     * before revealing sensitive vault documents.
     */
    @Transactional(readOnly = true)
    public boolean verifyPassword(UUID userId, String rawPassword) {
        User user = userRepository.findById(userId)
                .orElseThrow(InvalidCredentialsException::new);

        if (rawPassword == null || !passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
            log.warn("Step-up password verification failed for user ID: {}", userId);
            throw new InvalidCredentialsException();
        }

        return true;
    }
}
