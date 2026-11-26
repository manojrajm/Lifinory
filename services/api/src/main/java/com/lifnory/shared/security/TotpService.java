package com.lifnory.shared.security;

import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.OptionalLong;

/**
 * Pure Java RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30s period) compatible with
 * Google Authenticator, Microsoft Authenticator, and Authy.
 */
@Service
public class TotpService {

    private static final String BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final int SECRET_BYTE_LENGTH = 20; // 160-bit RFC 4226 recommended secret
    private static final int TIME_STEP_SECONDS = 30;
    private static final int DIGITS = 6;
    private static final int ALLOWED_DRIFT_WINDOWS = 1; // +/- 30s tolerance

    private final SecureRandom secureRandom = new SecureRandom();

    public String generateBase32Secret() {
        byte[] bytes = new byte[SECRET_BYTE_LENGTH];
        secureRandom.nextBytes(bytes);
        return encodeBase32(bytes);
    }

    public String buildOtpAuthUri(String issuer, String accountEmail, String base32Secret) {
        String encodedIssuer = urlEncode(issuer);
        String encodedAccount = urlEncode(accountEmail);
        return String.format(
                "otpauth://totp/%s:%s?secret=%s&issuer=%s&algorithm=SHA1&digits=%d&period=%d",
                encodedIssuer, encodedAccount, base32Secret, encodedIssuer, DIGITS, TIME_STEP_SECONDS
        );
    }

    /**
     * Verifies a 6-digit TOTP code and returns the matching time-step counter if valid.
     * Prevents replay attacks when callers track {@code lastUsedStep}.
     */
    public OptionalLong verifyCode(String base32Secret, String code, Long lastUsedStep) {
        if (base32Secret == null || code == null) {
            return OptionalLong.empty();
        }
        String sanitized = code.trim().replaceAll("\\s+", "");
        if (!sanitized.matches("^\\d{6}$")) {
            return OptionalLong.empty();
        }

        long currentStep = Instant.now().getEpochSecond() / TIME_STEP_SECONDS;
        byte[] secretBytes = decodeBase32(base32Secret);

        for (int offset = -ALLOWED_DRIFT_WINDOWS; offset <= ALLOWED_DRIFT_WINDOWS; offset++) {
            long candidateStep = currentStep + offset;
            if (lastUsedStep != null && candidateStep <= lastUsedStep) {
                continue;
            }
            String expected = generateCodeForStep(secretBytes, candidateStep);
            if (constantTimeEquals(expected, sanitized)) {
                return OptionalLong.of(candidateStep);
            }
        }
        return OptionalLong.empty();
    }

    /**
     * Generates a TOTP code for the current moment (used in verification tests).
     */
    public String generateCurrentCode(String base32Secret) {
        long currentStep = Instant.now().getEpochSecond() / TIME_STEP_SECONDS;
        return generateCodeForStep(decodeBase32(base32Secret), currentStep);
    }

    private String generateCodeForStep(byte[] key, long step) {
        try {
            byte[] counter = ByteBuffer.allocate(8).putLong(step).array();
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] hash = mac.doFinal(counter);

            int offset = hash[hash.length - 1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24)
                    | ((hash[offset + 1] & 0xFF) << 16)
                    | ((hash[offset + 2] & 0xFF) << 8)
                    | (hash[offset + 3] & 0xFF);
            int otp = binary % (int) Math.pow(10, DIGITS);
            return String.format("%0" + DIGITS + "d", otp);
        } catch (Exception e) {
            throw new IllegalStateException("TOTP generation failed", e);
        }
    }

    private static boolean constantTimeEquals(String a, String b) {
        if (a.length() != b.length()) return false;
        int diff = 0;
        for (int i = 0; i < a.length(); i++) {
            diff |= a.charAt(i) ^ b.charAt(i);
        }
        return diff == 0;
    }

    private static String urlEncode(String val) {
        return URLEncoder.encode(val, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static String encodeBase32(byte[] data) {
        StringBuilder out = new StringBuilder((data.length * 8 + 4) / 5);
        int buffer = 0;
        int bitsLeft = 0;
        for (byte b : data) {
            buffer = (buffer << 8) | (b & 0xFF);
            bitsLeft += 8;
            while (bitsLeft >= 5) {
                int index = (buffer >> (bitsLeft - 5)) & 0x1F;
                bitsLeft -= 5;
                out.append(BASE32_ALPHABET.charAt(index));
            }
        }
        if (bitsLeft > 0) {
            int index = (buffer << (5 - bitsLeft)) & 0x1F;
            out.append(BASE32_ALPHABET.charAt(index));
        }
        return out.toString();
    }

    private static byte[] decodeBase32(String base32) {
        String normalized = base32.trim().replace("=", "").replaceAll("\\s+", "").toUpperCase();
        byte[] bytes = new byte[(normalized.length() * 5) / 8];
        int buffer = 0;
        int bitsLeft = 0;
        int count = 0;
        for (int i = 0; i < normalized.length(); i++) {
            int val = BASE32_ALPHABET.indexOf(normalized.charAt(i));
            if (val < 0) {
                throw new IllegalArgumentException("Invalid Base32 character");
            }
            buffer = (buffer << 5) | val;
            bitsLeft += 5;
            if (bitsLeft >= 8) {
                bytes[count++] = (byte) ((buffer >> (bitsLeft - 8)) & 0xFF);
                bitsLeft -= 8;
            }
        }
        return bytes;
    }
}
