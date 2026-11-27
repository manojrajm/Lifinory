package com.lifnory.identity.application;

import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Sends enterprise-grade, responsive transactional HTML emails via SMTP
 * (Gmail/SES/Brevo in production, Mailpit locally) with inline CID branding.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    public enum EventTone {
        INFO("#0284C7", "#E0F2FE", "#0369A1"),
        SUCCESS("#059669", "#D1FAE5", "#047857"),
        WARNING("#D97706", "#FEF3C7", "#B45309"),
        URGENT("#DC2626", "#FEE2E2", "#B91C1C");

        final String accentHex;
        final String pillBg;
        final String pillText;

        EventTone(String accentHex, String pillBg, String pillText) {
            this.accentHex = accentHex;
            this.pillBg = pillBg;
            this.pillText = pillText;
        }
    }

    private static final String LOGO_CLASSPATH = "static/email/lifnory-logo.png";
    private static final String LOGO_CONTENT_ID = "lifnoryLogo";
    private static final DateTimeFormatter TS_FMT =
            DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm 'IST'").withZone(ZoneId.of("Asia/Kolkata"));

    private final JavaMailSender mailSender;

    @Value("${app.mail.from:no-reply@lifnory.local}")
    private String fromAddress;

    @Value("${app.mail.sender-name:LiFNORY Sovereign Vault}")
    private String senderName;

    /**
     * Sends onboarding confirmation immediately after a new user account and vault are provisioned.
     */
    @Async
    public void sendWelcomeEmailAsync(String toEmail, String fullName, UUID vaultId) {
        try {
            String safeName = safeDisplayName(fullName);
            String shortVault = vaultId != null ? vaultId.toString().substring(0, 8).toUpperCase() : "PROVISIONED";

            Map<String, String> details = new LinkedHashMap<>();
            details.put("Registered Account", toEmail);
            details.put("Vault Reference ID", shortVault + " ••••");
            details.put("Private Storage Quota", "5.0 GB Isolated S3 Vault");
            details.put("Account Status", "Active & Ready");

            String bodyHtml = renderDetailsCard("ACCOUNT SUMMARY", details) + """
                    <div style="margin-top:20px;padding:16px 18px;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;">
                      <div style="font-size:11px;font-weight:700;letter-spacing:0.8px;color:#475569;text-transform:uppercase;margin-bottom:10px;">Recommended Security Setup</div>
                      <table role="presentation" width="100%%" cellspacing="0" cellpadding="0">
                        <tr><td style="padding:4px 0;font-size:13.5px;color:#1E293B;line-height:1.5;"><strong>1. Protect Key Records:</strong> Upload passports, PAN, policies, and medical records into organized categories.</td></tr>
                        <tr><td style="padding:4px 0;font-size:13.5px;color:#1E293B;line-height:1.5;"><strong>2. Harden Vault Access:</strong> Enable Biometric Lock and Authenticator 2FA under <em>Profile &rarr; Security</em>.</td></tr>
                        <tr><td style="padding:4px 0;font-size:13.5px;color:#1E293B;line-height:1.5;"><strong>3. Configure Trusted Circle:</strong> Nominate a family member with a 24h–72h emergency delay window.</td></tr>
                      </table>
                    </div>
                    """;

            String html = renderMncTemplate(
                    "VAULT PROVISIONED",
                    EventTone.SUCCESS,
                    "Welcome to LiFNORY, " + escapeHtml(safeName),
                    "Your personal Sovereign Digital Vault has been provisioned. Your critical life documents, renewal reminders, and emergency contacts now live in one private, server-authorized workspace.",
                    bodyHtml,
                    "If you did not register for LiFNORY, please ignore this email or contact support to deactivate the address."
            );

            sendHtmlEmail(toEmail, "Welcome to LiFNORY • Your Sovereign Vault Is Ready", html);
            log.info("Dispatched welcome onboarding email to {}", toEmail);
        } catch (Exception e) {
            log.warn("Non-fatal failure sending welcome email to {}: {}", toEmail, e.getMessage());
        }
    }

    /**
     * Dispatches the 6-digit password reset OTP synchronously so SMTP transport errors surface accurately.
     */
    public void sendPasswordResetOtp(String toEmail, String fullName, String otpCode, int ttlMinutes) {
        String safeName = safeDisplayName(fullName);
        String formattedOtp = otpCode.length() == 6
                ? otpCode.substring(0, 3) + "   " + otpCode.substring(3)
                : otpCode;

        String bodyHtml = """
                <div style="margin:20px 0;padding:24px 18px;background-color:#F8FAFC;border:1.5px solid #0284C7;border-radius:12px;text-align:center;">
                  <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;color:#0369A1;text-transform:uppercase;margin-bottom:10px;">One-Time Verification Code</div>
                  <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;font-weight:800;letter-spacing:8px;color:#0F172A;line-height:1.2;">%s</div>
                  <div style="margin-top:10px;font-size:12.5px;font-weight:600;color:#475569;">Valid for %d minutes &bull; Single-use only</div>
                </div>
                <div style="padding:14px 16px;background-color:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;font-size:13px;line-height:1.55;color:#92400E;">
                  <strong>Security Notice:</strong> Never share this verification code with anyone. LiFNORY support will never ask for your OTP, recovery key, or master password.
                </div>
                """.formatted(escapeHtml(formattedOtp), ttlMinutes);

        String html = renderMncTemplate(
                "VERIFICATION CODE",
                EventTone.INFO,
                "Password Recovery Verification",
                "Hi " + escapeHtml(safeName) + ", we received a request to reset the Master Password for your LiFNORY Sovereign Vault. Enter the verification code below in the app to continue:",
                bodyHtml,
                "If you did not request a password reset, you can safely ignore this email — your vault remains encrypted and locked."
        );

        sendHtmlEmail(toEmail, "LiFNORY Security • Password Recovery Code: " + otpCode, html);
        log.info("Dispatched password recovery OTP email via SMTP to {}", toEmail);
    }

    /**
     * Sends structured security and credential audit notifications with key-value event telemetry.
     */
    @Async
    public void sendSecurityEventEmailAsync(
            String toEmail,
            String fullName,
            String subjectTitle,
            String description,
            String badgeLabel,
            EventTone tone,
            Map<String, String> details
    ) {
        try {
            String safeName = safeDisplayName(fullName);
            Map<String, String> enriched = new LinkedHashMap<>();
            if (details != null) {
                enriched.putAll(details);
            }
            enriched.putIfAbsent("Account Email", toEmail);
            enriched.putIfAbsent("Recorded At", TS_FMT.format(ZonedDateTime.now()));

            String bodyHtml = renderDetailsCard("SECURITY EVENT DETAILS", enriched) + """
                    <div style="margin-top:18px;padding:14px 16px;background-color:#F8FAFC;border-left:3px solid %s;border-radius:6px;font-size:13px;line-height:1.55;color:#334155;">
                      <strong>Did you authorize this change?</strong> If you do not recognize this activity, open <strong>LiFNORY &rarr; Profile &rarr; Active Devices &amp; Sessions</strong> immediately to revoke sessions and rotate your Master Password.
                    </div>
                    """.formatted(tone.accentHex);

            String html = renderMncTemplate(
                    badgeLabel,
                    tone,
                    escapeHtml(subjectTitle),
                    "Hi " + escapeHtml(safeName) + ", " + escapeHtml(description),
                    bodyHtml,
                    "Automated security notification dispatched for audit transparency."
            );

            sendHtmlEmail(toEmail, "LiFNORY Security Alert • " + subjectTitle, html);
            log.info("Dispatched security event email '{}' to {}", subjectTitle, toEmail);
        } catch (Exception e) {
            log.warn("Non-fatal failure sending security event '{}' to {}: {}", subjectTitle, toEmail, e.getMessage());
        }
    }

    /**
     * Sends a formatted Trusted Circle nomination invite showing owner, relationship, scope, and delay window.
     */
    @Async
    public void sendCircleNominationInviteAsync(
            String nomineeEmail,
            String nomineeName,
            String ownerName,
            String relationship,
            List<String> categoryNames,
            int delayHours
    ) {
        try {
            String safeNominee = safeDisplayName(nomineeName);
            String safeOwner = safeDisplayName(ownerName);

            Map<String, String> details = new LinkedHashMap<>();
            details.put("Vault Owner", safeOwner);
            details.put("Designated Role", relationship);
            details.put("Challenge Window", delayHours + " Hours (Owner Veto Enabled)");

            String bodyHtml = renderDetailsCard("NOMINATION POLICY SUMMARY", details)
                    + renderCategoryChipsCard("Permitted Emergency Categories", categoryNames)
                    + """
                    <div style="margin-top:18px;padding:16px 18px;background-color:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;">
                      <div style="font-size:11px;font-weight:700;letter-spacing:0.8px;color:#1D4ED8;text-transform:uppercase;margin-bottom:8px;">How to Accept Nomination</div>
                      <div style="font-size:13.5px;color:#1E293B;line-height:1.6;">
                        1. Open <strong>LiFNORY</strong> (register or sign in using <strong>%s</strong>).<br/>
                        2. Navigate to <strong>Circle &rarr; My Nominations</strong>.<br/>
                        3. Tap <strong>Accept Nomination</strong> to verify your trusted link.
                      </div>
                    </div>
                    """.formatted(escapeHtml(nomineeEmail));

            String html = renderMncTemplate(
                    "CIRCLE INVITATION",
                    EventTone.INFO,
                    "You've Been Nominated to a Trusted Circle",
                    "Hi " + escapeHtml(safeNominee) + ", <strong>" + escapeHtml(safeOwner) + "</strong> nominated you as a Trusted Circle emergency contact. Being nominated grants zero immediate file access until an emergency handover passes the time-lock challenge.",
                    bodyHtml,
                    "If you do not know " + escapeHtml(safeOwner) + ", you can safely ignore or decline this nomination inside the app."
            );

            sendHtmlEmail(nomineeEmail, "LiFNORY Trusted Circle • Nomination from " + safeOwner, html);
            log.info("Dispatched Trusted Circle nomination email to {}", nomineeEmail);
        } catch (Exception e) {
            log.warn("Non-fatal failure sending nomination email to {}: {}", nomineeEmail, e.getMessage());
        }
    }

    /**
     * Alerts the vault owner urgently when a nominee initiates an emergency handover countdown.
     */
    @Async
    public void sendEmergencyRequestedAlertAsync(
            String ownerEmail,
            String ownerName,
            String nomineeName,
            String relationship,
            List<String> categoryNames,
            String reason,
            int delayHours
    ) {
        try {
            String safeOwner = safeDisplayName(ownerName);
            String safeNominee = safeDisplayName(nomineeName);

            Map<String, String> details = new LinkedHashMap<>();
            details.put("Requested By", safeNominee + (relationship != null ? " (" + relationship + ")" : ""));
            details.put("Stated Reason", "\"" + reason + "\"");
            details.put("Auto-Unlocks In", delayHours + " Hours (unless denied)");
            details.put("Requested At", TS_FMT.format(ZonedDateTime.now()));

            String bodyHtml = renderDetailsCard("EMERGENCY REQUEST DETAILS", details)
                    + renderCategoryChipsCard("Requested Vault Categories", categoryNames)
                    + """
                    <div style="margin-top:18px;padding:16px 18px;background-color:#FEF2F2;border:1px solid #FECACA;border-radius:10px;font-size:13.5px;line-height:1.6;color:#7F1D1D;">
                      <strong>Immediate Owner Action:</strong><br/>
                      &bull; <strong>Unauthorized or Not an Emergency?</strong> Open <em>LiFNORY &rarr; Circle</em> and tap <strong>Deny &amp; Lock</strong> immediately to cancel.<br/>
                      &bull; <strong>Valid Emergency?</strong> Tap <strong>Approve &amp; Unlock Now</strong> to skip the countdown timer.
                    </div>
                    """;

            String html = renderMncTemplate(
                    "URGENT • ACTION REQUIRED",
                    EventTone.URGENT,
                    "Emergency Vault Access Requested",
                    "Hi " + escapeHtml(safeOwner) + ", your verified nominee <strong>" + escapeHtml(safeNominee) + "</strong> has initiated an emergency handover request on your vault.",
                    bodyHtml,
                    "This countdown alert is sent immediately to protect your sovereign vault against unauthorized access."
            );

            sendHtmlEmail(ownerEmail, "URGENT • LiFNORY Emergency Access Requested by " + safeNominee, html);
            log.info("Dispatched emergency handover request alert to owner {}", ownerEmail);
        } catch (Exception e) {
            log.warn("Non-fatal failure sending emergency request alert to {}: {}", ownerEmail, e.getMessage());
        }
    }

    /**
     * Notifies the nominee when an emergency handover request is granted, auto-released, or denied.
     */
    @Async
    public void sendEmergencyDecisionEmailAsync(
            String nomineeEmail,
            String nomineeName,
            String ownerName,
            List<String> categoryNames,
            boolean granted,
            boolean autoReleased
    ) {
        try {
            String safeNominee = safeDisplayName(nomineeName);
            String safeOwner = ownerName != null && !ownerName.isBlank() ? ownerName : "Vault Owner";

            String badgeLabel = granted ? (autoReleased ? "AUTO-RELEASED" : "ACCESS GRANTED") : "ACCESS DENIED & LOCKED";
            EventTone tone = granted ? EventTone.SUCCESS : EventTone.URGENT;
            String title = granted
                    ? (autoReleased ? "Emergency Handover Released" : "Emergency Vault Access Granted")
                    : "Emergency Handover Request Rejected";
            String lead = granted
                    ? ("Hi " + escapeHtml(safeNominee) + ", "
                        + (autoReleased
                            ? "the emergency challenge waiting window elapsed without owner objection. Scoped read-only documents are now unlocked."
                            : "<strong>" + escapeHtml(safeOwner) + "</strong> approved your emergency handover request. Scoped read-only vault documents are now available."))
                    : ("Hi " + escapeHtml(safeNominee) + ", <strong>" + escapeHtml(safeOwner) + "</strong> denied and locked the emergency access request. No vault documents were released.");

            Map<String, String> details = new LinkedHashMap<>();
            details.put("Vault Owner", safeOwner);
            details.put("Outcome", granted ? "Read-Only Pre-Signed Stream Active" : "Locked • Zero Access Granted");
            if (granted) {
                details.put("Access Location", "LiFNORY -> Circle -> My Nominations");
            }
            details.put("Updated At", TS_FMT.format(ZonedDateTime.now()));

            String bodyHtml = renderDetailsCard("HANDOVER DECISION SUMMARY", details)
                    + (granted ? renderCategoryChipsCard("Unlocked Vault Categories", categoryNames) : "");

            String html = renderMncTemplate(
                    badgeLabel,
                    tone,
                    title,
                    lead,
                    bodyHtml,
                    "All emergency handover actions and document views are recorded in the vault Audit Activity Centre."
            );

            sendHtmlEmail(nomineeEmail, "LiFNORY Emergency Handover • " + title, html);
            log.info("Dispatched emergency decision email ({}) to {}", badgeLabel, nomineeEmail);
        } catch (Exception e) {
            log.warn("Non-fatal failure sending decision email to {}: {}", nomineeEmail, e.getMessage());
        }
    }

    /**
     * Legacy compatibility helper delegating generic security alerts to the enterprise layout.
     */
    @Async
    public void sendSecurityAlertAsync(String toEmail, String fullName, String title, String summary) {
        Map<String, String> details = new LinkedHashMap<>();
        details.put("Event Type", title);
        sendSecurityEventEmailAsync(
                toEmail,
                fullName,
                title,
                summary,
                "SECURITY ALERT",
                EventTone.INFO,
                details
        );
    }

    void sendHtmlEmail(String toEmail, String subject, String htmlBody) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(
                    message,
                    MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED,
                    StandardCharsets.UTF_8.name()
            );
            helper.setFrom(new InternetAddress(fromAddress, senderName));
            helper.setTo(toEmail);
            helper.setSubject(subject);
            helper.setText(htmlBody, true);

            ClassPathResource logoResource = new ClassPathResource(LOGO_CLASSPATH);
            if (logoResource.exists()) {
                helper.addInline(LOGO_CONTENT_ID, logoResource, "image/png");
            }

            mailSender.send(message);
        } catch (Exception e) {
            throw new IllegalStateException("SMTP delivery failed: " + e.getMessage(), e);
        }
    }

    String renderMncTemplate(
            String badgeLabel,
            EventTone tone,
            String heading,
            String leadParagraphHtml,
            String bodyHtml,
            String footerDisclaimer
    ) {
        return """
            <!DOCTYPE html>
            <html lang="en">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <title>%s</title>
            </head>
            <body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#0F172A;">
              <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="background-color:#F1F5F9;padding:28px 12px;">
                <tr>
                  <td align="center">
                    <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%%;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;box-shadow:0 4px 20px rgba(15,23,42,0.06);">
                      <!-- Top Enterprise Navy Brand Header -->
                      <tr>
                        <td style="background-color:#071636;padding:20px 26px;border-bottom:3px solid %s;">
                          <table role="presentation" width="100%%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td valign="middle" style="text-align:left;">
                                <table role="presentation" cellspacing="0" cellpadding="0">
                                  <tr>
                                    <td valign="middle" style="padding-right:12px;">
                                      <img src="cid:%s" width="40" height="40" alt="LiFNORY" style="display:block;border:0;border-radius:9px;" />
                                    </td>
                                    <td valign="middle">
                                      <div style="font-size:18px;font-weight:800;letter-spacing:1.2px;color:#FFFFFF;line-height:1.15;">LiFNORY<sup style="font-size:9px;font-weight:600;color:#93C5FD;">&trade;</sup></div>
                                      <div style="font-size:10px;font-weight:600;letter-spacing:1.4px;color:#93C5FD;text-transform:uppercase;margin-top:2px;">Sovereign Digital Vault</div>
                                    </td>
                                  </tr>
                                </table>
                              </td>
                              <td valign="middle" align="right" style="text-align:right;">
                                <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:%s;color:%s;font-size:10.5px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;">%s</span>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>

                      <!-- Main Content -->
                      <tr>
                        <td style="padding:28px 26px 24px 26px;">
                          <h1 style="margin:0 0 12px 0;font-size:21px;font-weight:800;color:#0F172A;line-height:1.3;">%s</h1>
                          <p style="margin:0 0 18px 0;font-size:14.5px;line-height:1.65;color:#334155;">%s</p>
                          %s
                        </td>
                      </tr>

                      <!-- MNC Footer -->
                      <tr>
                        <td style="padding:18px 26px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;">
                          <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:#64748B;">%s</p>
                          <p style="margin:0;font-size:11px;line-height:1.5;color:#94A3B8;">&copy; 2026 LiFNORY Sovereign Digital Vault &bull; Automated Security Dispatch &bull; Please do not reply to this mailbox.</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """.formatted(
                escapeHtml(heading),
                tone.accentHex,
                LOGO_CONTENT_ID,
                tone.pillBg,
                tone.pillText,
                escapeHtml(badgeLabel),
                heading,
                leadParagraphHtml,
                bodyHtml != null ? bodyHtml : "",
                escapeHtml(footerDisclaimer)
        );
    }

    private String renderDetailsCard(String sectionHeading, Map<String, String> rows) {
        if (rows == null || rows.isEmpty()) return "";
        StringBuilder rowsHtml = new StringBuilder();
        for (Map.Entry<String, String> entry : rows.entrySet()) {
            rowsHtml.append("""
                    <tr>
                      <td style="padding:8px 0;border-bottom:1px solid #E2E8F0;font-size:12.5px;color:#64748B;font-weight:600;width:40%%;vertical-align:top;">%s</td>
                      <td style="padding:8px 0;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;font-weight:700;text-align:right;vertical-align:top;">%s</td>
                    </tr>
                    """.formatted(escapeHtml(entry.getKey()), escapeHtml(entry.getValue())));
        }

        return """
                <div style="margin-top:6px;padding:16px 18px;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;">
                  <div style="font-size:11px;font-weight:700;letter-spacing:0.8px;color:#475569;text-transform:uppercase;margin-bottom:8px;">%s</div>
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0">
                    %s
                  </table>
                </div>
                """.formatted(escapeHtml(sectionHeading), rowsHtml);
    }

    private String renderCategoryChipsCard(String title, List<String> categoryNames) {
        if (categoryNames == null || categoryNames.isEmpty()) return "";
        StringBuilder chips = new StringBuilder();
        for (String cat : categoryNames) {
            chips.append("""
                    <span style="display:inline-block;margin:4px 6px 4px 0;padding:5px 10px;border-radius:999px;background-color:#E0F2FE;border:1px solid #BAE6FD;color:#0369A1;font-size:12px;font-weight:700;">%s</span>
                    """.formatted(escapeHtml(cat)));
        }
        return """
                <div style="margin-top:14px;padding:14px 18px;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;">
                  <div style="font-size:11px;font-weight:700;letter-spacing:0.8px;color:#475569;text-transform:uppercase;margin-bottom:6px;">%s</div>
                  <div>%s</div>
                </div>
                """.formatted(escapeHtml(title), chips);
    }

    private static String safeDisplayName(String fullName) {
        return fullName != null && !fullName.isBlank() ? fullName.trim() : "Vault Owner";
    }

    private static String escapeHtml(String input) {
        if (input == null) return "";
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
