package com.lifnory.identity.application;

import com.lifnory.identity.domain.MfaBackupCode;
import com.lifnory.identity.domain.PasswordResetToken;
import com.lifnory.identity.domain.User;
import com.lifnory.identity.dto.MfaEnableResponse;
import com.lifnory.identity.dto.MfaSetupResponse;
import com.lifnory.identity.dto.RecoveryKeyResponse;
import com.lifnory.identity.infrastructure.MfaBackupCodeRepository;
import com.lifnory.identity.infrastructure.PasswordResetTokenRepository;
import com.lifnory.identity.infrastructure.UserRepository;
import com.lifnory.shared.exception.BadRequestException;
import com.lifnory.shared.exception.InvalidCredentialsException;
import com.lifnory.shared.exception.TooManyRequestsException;
import com.lifnory.shared.security.AesGcmCryptoService;
import com.lifnory.shared.security.TotpService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalLong;
import java.util.UUID;

/**
 * Handles password changes, SMTP OTP password resets, 24-character sovereign recovery kits,
 * and RFC 6238 TOTP 2FA lifecycle + backup codes.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class SecurityRecoveryService {

    private static final String RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int OTP_TTL_MINUTES = 10;
    private static final int OTP_RESEND_COOLDOWN_SECONDS = 60;
    private static final int BACKUP_CODE_COUNT = 8;

    private final UserRepository userRepository;
    private final MfaBackupCodeRepository backupCodeRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AesGcmCryptoService aesGcmCryptoService;
    private final TotpService totpService;
    private final EmailService emailService;
    private final SessionService sessionService;

    private final SecureRandom secureRandom = new SecureRandom();

    /**
     * Changes password in-app, revokes other active sessions, and dispatches SMTP alert.
     */
    @Transactional
    public void changePassword(UUID userId, UUID currentSessionId, String currentPassword, String newPassword) {
        User user = getActiveUser(userId);
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new InvalidCredentialsException("Current master password is incorrect.");
        }
        if (passwordEncoder.matches(newPassword, user.getPasswordHash())) {
            throw new BadRequestException("New master password must differ from your current password.");
        }

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setPasswordUpdatedAt(Instant.now());
        userRepository.save(user);

        sessionService.revokeOtherSessions(userId, currentSessionId);
        emailService.sendSecurityEventEmailAsync(
                user.getEmail(),
                user.getFullName(),
                "Master Password Changed",
                "your LiFNORY Sovereign Vault Master Password was updated and all other active sessions were signed out.",
                "SECURITY UPDATE",
                EmailService.EventTone.INFO,
                java.util.Map.of("Event", "Password Updated", "Other Sessions", "Signed Out")
        );
    }

    /**
     * Generates a 24-character Sovereign Recovery Key (shown once) and stores its BCrypt hash.
     */
    @Transactional
    public RecoveryKeyResponse generateRecoveryKey(UUID userId, String currentPassword) {
        User user = getActiveUser(userId);
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new InvalidCredentialsException("Incorrect master password.");
        }

        String rawKey = buildFormattedRecoveryKey();
        String canonical = canonicalizeKey(rawKey);
        String hint = canonical.substring(canonical.length() - 4);
        Instant now = Instant.now();

        user.setRecoveryKeyHash(passwordEncoder.encode(canonical));
        user.setRecoveryKeyHint(hint);
        user.setRecoveryKeyCreatedAt(now);
        userRepository.save(user);

        emailService.sendSecurityEventEmailAsync(
                user.getEmail(),
                user.getFullName(),
                "Vault Recovery Key Generated",
                "a new 24-character Sovereign Recovery Key was generated for your account.",
                "RECOVERY KEY",
                EmailService.EventTone.WARNING,
                java.util.Map.of("Key Suffix Hint", "•••• " + hint, "Protection", "BCrypt Salted Hash")
        );

        return new RecoveryKeyResponse(rawKey, hint, now);
    }

    /**
     * Generates a 6-digit OTP, stores its SHA-256 hash, and sends it via SMTP.
     */
    @Transactional
    public void sendForgotPasswordOtp(String rawEmail) {
        String normalizedEmail = rawEmail.trim().toLowerCase();
        User user = userRepository.findByEmailActive(normalizedEmail).orElse(null);
        if (user == null) {
            // Prevent account enumeration while keeping timing consistent
            log.info("Forgot-password requested for unregistered email: {}", normalizedEmail);
            return;
        }

        Instant now = Instant.now();
        PasswordResetToken latest = resetTokenRepository
                .findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(user.getId())
                .orElse(null);
        if (latest != null && latest.getCreatedAt().plusSeconds(OTP_RESEND_COOLDOWN_SECONDS).isAfter(now)) {
            throw new TooManyRequestsException("Please wait 60 seconds before requesting another recovery code.");
        }

        resetTokenRepository.invalidateActiveTokensForUser(user.getId(), now);

        String otp = String.format("%06d", secureRandom.nextInt(1_000_000));
        String otpHash = SessionService.sha256Hex(normalizedEmail + ":" + otp);

        PasswordResetToken token = PasswordResetToken.builder()
                .userId(user.getId())
                .tokenHash(otpHash)
                .expiresAt(now.plus(OTP_TTL_MINUTES, ChronoUnit.MINUTES))
                .attemptCount(0)
                .maxAttempts(5)
                .build();
        resetTokenRepository.save(token);

        emailService.sendPasswordResetOtp(user.getEmail(), user.getFullName(), otp, OTP_TTL_MINUTES);
    }

    /**
     * Resets master password using either an SMTP 6-digit OTP or the 24-char Sovereign Recovery Key.
     */
    @Transactional
    public void resetPassword(String rawEmail, String otpCode, String recoveryKey, String newPassword) {
        String normalizedEmail = rawEmail.trim().toLowerCase();
        boolean hasOtp = otpCode != null && !otpCode.isBlank();
        boolean hasRecoveryKey = recoveryKey != null && !recoveryKey.isBlank();

        if (!hasOtp && !hasRecoveryKey) {
            throw new BadRequestException("Provide either the 6-digit email OTP or your 24-character Recovery Key.");
        }

        User user = userRepository.findByEmailActive(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("Invalid recovery credentials or code."));

        Instant now = Instant.now();
        if (hasRecoveryKey) {
            verifyAndConsumeRecoveryKey(user, recoveryKey);
        } else {
            verifyAndConsumeOtp(user, normalizedEmail, otpCode, now);
        }

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setPasswordUpdatedAt(now);
        userRepository.save(user);

        sessionService.revokeAllSessions(user.getId());
        emailService.sendSecurityEventEmailAsync(
                user.getEmail(),
                user.getFullName(),
                "Master Password Reset Completed",
                "your LiFNORY Vault password was reset via account recovery. All previous active sessions were signed out.",
                "RECOVERY COMPLETE",
                EmailService.EventTone.INFO,
                java.util.Map.of("Method", hasRecoveryKey ? "24-Char Recovery Key" : "Email OTP", "Sessions", "All Revoked")
        );
    }

    /**
     * Step 1 of 2FA setup: verifies password and stages an encrypted pending Base32 secret.
     */
    @Transactional
    public MfaSetupResponse initiateTotpSetup(UUID userId, String currentPassword) {
        User user = getActiveUser(userId);
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new InvalidCredentialsException("Incorrect master password.");
        }
        if (user.isMfaEnabled()) {
            throw new BadRequestException("Two-Factor Authentication is already enabled.");
        }

        String secret = totpService.generateBase32Secret();
        user.setPendingTotpSecretEncrypted(aesGcmCryptoService.encrypt(secret));
        userRepository.save(user);

        String otpAuthUri = totpService.buildOtpAuthUri("LiFNORY", user.getEmail(), secret);
        return new MfaSetupResponse(secret, otpAuthUri, "LiFNORY", user.getEmail());
    }

    /**
     * Step 2 of 2FA setup: verifies first 6-digit TOTP code, enables 2FA, and issues 8 backup codes.
     */
    @Transactional
    public MfaEnableResponse enableTotp(UUID userId, String code) {
        User user = getActiveUser(userId);
        if (user.getPendingTotpSecretEncrypted() == null) {
            throw new BadRequestException("Start 2FA setup before verifying a code.");
        }

        String pendingSecret = aesGcmCryptoService.decrypt(user.getPendingTotpSecretEncrypted());
        OptionalLong matchedStep = totpService.verifyCode(pendingSecret, code, null);
        if (matchedStep.isEmpty()) {
            throw new BadRequestException("Invalid 6-digit authenticator code. Check your device clock and try again.");
        }

        Instant now = Instant.now();
        user.setTotpSecretEncrypted(user.getPendingTotpSecretEncrypted());
        user.setPendingTotpSecretEncrypted(null);
        user.setMfaEnabled(true);
        user.setMfaEnabledAt(now);
        user.setLastTotpStepUsed(matchedStep.getAsLong());
        userRepository.save(user);

        List<String> backupCodes = generateAndStoreBackupCodes(user.getId());
        emailService.sendSecurityEventEmailAsync(
                user.getEmail(),
                user.getFullName(),
                "Two-Factor Authentication Enabled",
                "TOTP Two-Factor Authentication is now active on your LiFNORY Sovereign Vault.",
                "2FA PROTECTED",
                EmailService.EventTone.SUCCESS,
                java.util.Map.of("Method", "Authenticator App (TOTP)", "Backup Codes", "8 Codes Generated")
        );

        return new MfaEnableResponse(true, now, backupCodes);
    }

    /**
     * Disables 2FA after verifying both master password and a valid TOTP/backup code.
     */
    @Transactional
    public void disableTotp(UUID userId, String currentPassword, String code) {
        User user = getActiveUser(userId);
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new InvalidCredentialsException("Incorrect master password.");
        }
        if (!user.isMfaEnabled()) {
            throw new BadRequestException("Two-Factor Authentication is not currently enabled.");
        }

        verifyUserSecondFactor(user, code);

        user.setMfaEnabled(false);
        user.setTotpSecretEncrypted(null);
        user.setPendingTotpSecretEncrypted(null);
        user.setMfaEnabledAt(null);
        user.setLastTotpStepUsed(null);
        userRepository.save(user);
        backupCodeRepository.deleteByUserId(userId);

        emailService.sendSecurityEventEmailAsync(
                user.getEmail(),
                user.getFullName(),
                "Two-Factor Authentication Disabled",
                "Two-Factor Authentication was turned off for your LiFNORY Vault.",
                "2FA DISABLED",
                EmailService.EventTone.WARNING,
                java.util.Map.of("MFA Status", "Disabled", "Recommendation", "Re-enable under Profile Security")
        );
    }

    /**
     * Rotates all 8 single-use backup codes after verifying master password + current TOTP code.
     */
    @Transactional
    public List<String> regenerateBackupCodes(UUID userId, String currentPassword, String code) {
        User user = getActiveUser(userId);
        if (!user.isMfaEnabled()) {
            throw new BadRequestException("Enable 2FA before regenerating backup codes.");
        }
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new InvalidCredentialsException("Incorrect master password.");
        }

        verifyUserSecondFactor(user, code);
        return generateAndStoreBackupCodes(userId);
    }

    /**
     * Verifies either a 6-digit TOTP code (with replay protection) or an unused single-use backup code.
     */
    @Transactional
    public void verifyUserSecondFactor(User user, String rawCode) {
        String sanitized = rawCode == null ? "" : rawCode.trim();
        if (sanitized.matches("^\\d{6}$") && user.getTotpSecretEncrypted() != null) {
            String secret = aesGcmCryptoService.decrypt(user.getTotpSecretEncrypted());
            OptionalLong matchedStep = totpService.verifyCode(secret, sanitized, user.getLastTotpStepUsed());
            if (matchedStep.isPresent()) {
                user.setLastTotpStepUsed(matchedStep.getAsLong());
                userRepository.save(user);
                return;
            }
            throw new InvalidCredentialsException("Invalid or already-used 2FA code.");
        }

        // Check single-use backup recovery codes (8-character alphanumeric, hyphen optional)
        String canonicalBackup = canonicalizeKey(sanitized);
        if (canonicalBackup.length() == 8) {
            List<MfaBackupCode> activeCodes = backupCodeRepository.findByUserIdAndUsedAtIsNullOrderByCreatedAtAsc(user.getId());
            for (MfaBackupCode candidate : activeCodes) {
                if (passwordEncoder.matches(canonicalBackup, candidate.getCodeHash())) {
                    candidate.setUsedAt(Instant.now());
                    backupCodeRepository.save(candidate);
                    return;
                }
            }
        }

        throw new InvalidCredentialsException("Invalid 2FA verification code or backup code.");
    }

    private void verifyAndConsumeOtp(User user, String normalizedEmail, String otpCode, Instant now) {
        PasswordResetToken token = resetTokenRepository
                .findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(user.getId())
                .orElseThrow(() -> new BadRequestException("No active recovery code found. Request a new OTP."));

        if (token.getExpiresAt().isBefore(now)) {
            token.setUsedAt(now);
            resetTokenRepository.save(token);
            throw new BadRequestException("Recovery OTP has expired. Please request a new code.");
        }

        if (token.getAttemptCount() >= token.getMaxAttempts()) {
            token.setUsedAt(now);
            resetTokenRepository.save(token);
            throw new TooManyRequestsException("Too many incorrect OTP attempts. Request a fresh recovery code.");
        }

        String sanitizedOtp = otpCode.trim().replaceAll("\\s+", "");
        String expectedHash = SessionService.sha256Hex(normalizedEmail + ":" + sanitizedOtp);
        if (!expectedHash.equals(token.getTokenHash())) {
            token.setAttemptCount(token.getAttemptCount() + 1);
            if (token.getAttemptCount() >= token.getMaxAttempts()) {
                token.setUsedAt(now);
            }
            resetTokenRepository.save(token);
            throw new BadRequestException("Incorrect 6-digit recovery OTP.");
        }

        token.setUsedAt(now);
        resetTokenRepository.save(token);
    }

    private void verifyAndConsumeRecoveryKey(User user, String rawRecoveryKey) {
        if (user.getRecoveryKeyHash() == null) {
            throw new BadRequestException("No Sovereign Recovery Key is configured for this account.");
        }
        String canonical = canonicalizeKey(rawRecoveryKey);
        if (!passwordEncoder.matches(canonical, user.getRecoveryKeyHash())) {
            throw new InvalidCredentialsException("Invalid Sovereign Recovery Key.");
        }
    }

    private List<String> generateAndStoreBackupCodes(UUID userId) {
        backupCodeRepository.deleteByUserId(userId);
        List<String> plainCodes = new ArrayList<>(BACKUP_CODE_COUNT);
        List<MfaBackupCode> entities = new ArrayList<>(BACKUP_CODE_COUNT);

        for (int i = 0; i < BACKUP_CODE_COUNT; i++) {
            String raw = randomChars(4) + "-" + randomChars(4);
            plainCodes.add(raw);
            entities.add(MfaBackupCode.builder()
                    .userId(userId)
                    .codeHash(passwordEncoder.encode(canonicalizeKey(raw)))
                    .build());
        }
        backupCodeRepository.saveAll(entities);
        return plainCodes;
    }

    private String buildFormattedRecoveryKey() {
        return "LFNY-" + randomChars(4) + "-" + randomChars(4) + "-" + randomChars(4) + "-" + randomChars(4) + "-" + randomChars(4);
    }

    private String randomChars(int len) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) {
            sb.append(RECOVERY_ALPHABET.charAt(secureRandom.nextInt(RECOVERY_ALPHABET.length())));
        }
        return sb.toString();
    }

    private static String canonicalizeKey(String raw) {
        return raw == null ? "" : raw.trim().replaceAll("[^A-Za-z0-9]", "").toUpperCase();
    }

    private User getActiveUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new InvalidCredentialsException("Account not found."));
    }
}
