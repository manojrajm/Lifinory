package com.lifnory.identity.application;

import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmailServiceTest {

    @Mock
    private JavaMailSender mailSender;

    private EmailService emailService;

    @BeforeEach
    void setUp() {
        emailService = new EmailService(mailSender);
        ReflectionTestUtils.setField(emailService, "fromAddress", "no-reply@lifnory.app");
        ReflectionTestUtils.setField(emailService, "senderName", "LiFNORY Sovereign Vault");
    }

    @Test
    void passwordResetOtpTemplateIncludesCidLogoAndCodeWithoutSecuredPlaceholder() {
        when(mailSender.createMimeMessage()).thenReturn(new MimeMessage(Session.getDefaultInstance(new Properties())));

        emailService.sendPasswordResetOtp("user@lifnory.app", "ManojRaj", "446696", 10);

        verify(mailSender, times(1)).send(any(MimeMessage.class));
        String html = emailService.renderMncTemplate(
                "VERIFICATION CODE",
                EmailService.EventTone.INFO,
                "Password Recovery Verification",
                "Code dispatched",
                "446   696",
                "Security notice"
        );
        assertTrue(html.contains("cid:lifnoryLogo"));
        assertTrue(html.contains("LiFNORY"));
        assertTrue(html.contains("446   696"));
        assertFalse(html.contains("S E C U R E D"));
    }

    @Test
    void allEmailTemplatesRenderAndDispatchCleanly() {
        when(mailSender.createMimeMessage()).thenReturn(new MimeMessage(Session.getDefaultInstance(new Properties())));

        emailService.sendWelcomeEmailAsync("user@lifnory.app", "ManojRaj", UUID.randomUUID());
        emailService.sendSecurityEventEmailAsync(
                "user@lifnory.app",
                "ManojRaj",
                "Two-Factor Authentication Enabled",
                "TOTP is active.",
                "2FA PROTECTED",
                EmailService.EventTone.SUCCESS,
                Map.of("Method", "Authenticator App")
        );
        emailService.sendCircleNominationInviteAsync(
                "nominee@lifnory.app",
                "Priya",
                "ManojRaj",
                "Spouse",
                List.of("Health & Medical", "Insurance"),
                24
        );
        emailService.sendEmergencyRequestedAlertAsync(
                "owner@lifnory.app",
                "ManojRaj",
                "Priya",
                "Spouse",
                List.of("Health & Medical"),
                "Hospital admission",
                24
        );
        emailService.sendEmergencyDecisionEmailAsync(
                "nominee@lifnory.app",
                "Priya",
                "ManojRaj",
                List.of("Health & Medical"),
                true,
                false
        );

        verify(mailSender, times(5)).send(any(MimeMessage.class));
    }
}
