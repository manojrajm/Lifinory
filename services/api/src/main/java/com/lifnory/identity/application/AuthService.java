package com.lifnory.identity.application;

import com.lifnory.audit.application.AuditLogService;
import com.lifnory.audit.domain.AuditCategory;
import com.lifnory.identity.domain.User;
import com.lifnory.identity.domain.UserSession;
import com.lifnory.identity.domain.UserStatus;
import com.lifnory.identity.dto.*;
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
 * Handles registration, password hashing, login (with optional 2FA challenge), and JWT/session creation.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final VaultRepository vaultRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final SessionService sessionService;
    private final SecurityRecoveryService securityRecoveryService;
    private final AuditLogService auditLogService;
    private final EmailService emailService;

    @Transactional
    public LoginResponse login(LoginRequest request, String clientIp, String userAgent) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        User user = userRepository.findByEmailActive(normalizedEmail)
                .orElseThrow(InvalidCredentialsException::new);

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            log.warn("Login failed: password mismatch for user: {}", normalizedEmail);
            throw new InvalidCredentialsException();
        }

        Vault vault = vaultRepository.findByOwnerUserId(user.getId()).orElse(null);
        UUID vaultId = vault != null ? vault.getId() : null;

        if (user.isMfaEnabled()) {
            String challengeToken = jwtService.generateMfaChallengeToken(user.getId(), user.getEmail());
            log.info("2FA challenge issued for user {}", user.getEmail());
            return LoginResponse.builder()
                    .mfaRequired(true)
                    .challengeToken(challengeToken)
                    .userId(user.getId())
                    .email(user.getEmail())
                    .fullName(user.getFullName())
                    .vaultId(vaultId)
                    .build();
        }

        return issueAuthenticatedSession(user, vaultId, clientIp, userAgent);
    }

    /**
     * Completes step-2 login after validating a 6-digit TOTP code or single-use backup code.
     */
    @Transactional
    public LoginResponse completeTwoFactorLogin(VerifyTwoFactorLoginRequest request, String clientIp, String userAgent) {
        UUID userId;
        try {
            userId = jwtService.validateMfaChallengeToken(request.challengeToken());
        } catch (Exception e) {
            throw new InvalidCredentialsException("2FA session expired. Please sign in again.");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(InvalidCredentialsException::new);

        securityRecoveryService.verifyUserSecondFactor(user, request.code());

        Vault vault = vaultRepository.findByOwnerUserId(user.getId()).orElse(null);
        UUID vaultId = vault != null ? vault.getId() : null;
        return issueAuthenticatedSession(user, vaultId, clientIp, userAgent);
    }

    private LoginResponse issueAuthenticatedSession(User user, UUID vaultId, String clientIp, String userAgent) {
        UserSession session = sessionService.createSession(
                user.getId(),
                clientIp,
                userAgent,
                jwtService.getExpirationSeconds()
        );
        String token = jwtService.generateToken(user.getId(), user.getEmail(), vaultId, session.getId());
        log.info("User {} logged in with session {}", user.getEmail(), session.getId());
        auditLogService.record(
                user.getId(),
                AuditCategory.AUTH,
                "LOGIN_SUCCESS",
                "Signed in to sovereign vault",
                userAgent != null && !userAgent.isBlank() ? userAgent : "Mobile/Web Client",
                session.getId(),
                clientIp
        );

        return LoginResponse.builder()
                .accessToken(token)
                .tokenType("Bearer")
                .expiresIn(jwtService.getExpirationSeconds())
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .vaultId(vaultId)
                .mfaRequired(false)
                .build();
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        if (userRepository.existsByEmailActive(normalizedEmail)) {
            log.warn("Registration rejected: email {} is already in use", normalizedEmail);
            throw new EmailAlreadyExistsException(normalizedEmail);
        }

        String hashedPassword = passwordEncoder.encode(request.getPassword());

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

        Vault vault = Vault.builder()
                .ownerUserId(savedUser.getId())
                .name(savedUser.getFullName() + "'s Vault")
                .build();

        Vault savedVault = vaultRepository.save(vault);
        log.info("Provisioned personal vault with id: {} for user: {}", savedVault.getId(), savedUser.getId());
        emailService.sendWelcomeEmailAsync(savedUser.getEmail(), savedUser.getFullName(), savedVault.getId());

        return AuthResponse.builder()
                .userId(savedUser.getId())
                .email(savedUser.getEmail())
                .fullName(savedUser.getFullName())
                .status(savedUser.getStatus())
                .vaultId(savedVault.getId())
                .message("Registration successful. Personal vault provisioned.")
                .build();
    }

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
