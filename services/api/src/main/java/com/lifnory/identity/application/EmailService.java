package com.lifnory.identity.application;

import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;

/**
 * Sends transactional HTML security emails via SMTP (Mailpit locally, Gmail/SES/SendGrid in Prod).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${app.mail.from:no-reply@lifnory.local}")
    private String fromAddress;

    @Value("${app.mail.sender-name:LiFNORY Sovereign Vault}")
    private String senderName;

    /**
     * Dispatches the 6-digit password reset OTP synchronously so SMTP transport errors surface accurately.
     */
    public void sendPasswordResetOtp(String toEmail, String fullName, String otpCode, int ttlMinutes) {
        String safeName = escapeHtml(fullName != null && !fullName.isBlank() ? fullName : "Vault Owner");
        String formattedOtp = otpCode.substring(0, 3) + " " + otpCode.substring(3);

        String subject = "LiFNORY Vault • Your Password Recovery Code: " + otpCode;
        String html = buildEmailTemplate(
                "Password Recovery Verification",
                "Hi " + safeName + ",",
                "We received a request to reset the Master Password for your LiFNORY Sovereign Vault. Use the one-time code below within <strong>" + ttlMinutes + " minutes</strong>:",
                formattedOtp,
                "If you did not request a password reset, ignore this email — your vault remains encrypted and locked."
        );

        sendHtmlEmail(toEmail, subject, html);
        log.info("Dispatched password recovery OTP email via SMTP to {}", toEmail);
    }

    /**
     * Sends non-blocking security alert notifications after sensitive credential or 2FA changes.
     */
    @Async
    public void sendSecurityAlertAsync(String toEmail, String fullName, String title, String summary) {
        try {
            String safeName = escapeHtml(fullName != null && !fullName.isBlank() ? fullName : "Vault Owner");
            String subject = "LiFNORY Security Alert • " + title;
            String html = buildEmailTemplate(
                    title,
                    "Hi " + safeName + ",",
                    escapeHtml(summary),
                    "SECURED",
                    "If this was not performed by you, immediately open Recovery Settings or revoke all active sessions."
            );
            sendHtmlEmail(toEmail, subject, html);
            log.info("Dispatched async security alert '{}' to {}", title, toEmail);
        } catch (Exception e) {
            log.warn("Non-fatal failure sending security alert '{}' to {}: {}", title, toEmail, e.getMessage());
        }
    }

    private void sendHtmlEmail(String toEmail, String subject, String htmlBody) {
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
            mailSender.send(message);
        } catch (Exception e) {
            throw new IllegalStateException("SMTP delivery failed: " + e.getMessage(), e);
        }
    }

    private String buildEmailTemplate(String heading, String greeting, String bodyText, String highlightBox, String footerNote) {
        return """
            <!DOCTYPE html>
            <html>
            <body style="margin:0;padding:0;background-color:#060B14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#E2E8F0;">
              <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
                <tr>
                  <td align="center">
                    <table role="presentation" width="520" cellspacing="0" cellpadding="0" style="background:linear-gradient(180deg,#0D1E3A 0%%,#081224 100%%);border:1px solid #1E3A5F;border-radius:18px;padding:32px;max-width:100%%;">
                      <tr>
                        <td style="text-align:center;padding-bottom:20px;border-bottom:1px solid #162B4D;">
                          <div style="font-size:20px;font-weight:800;letter-spacing:2px;color:#38BDF8;">LiFNORY</div>
                          <div style="font-size:11px;letter-spacing:1.4px;color:#94A3B8;margin-top:4px;text-transform:uppercase;">Sovereign Digital Vault</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-top:24px;">
                          <h2 style="margin:0 0 12px 0;font-size:20px;color:#FFFFFF;">%s</h2>
                          <p style="margin:0 0 12px 0;font-size:14px;color:#CBD5E1;">%s</p>
                          <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#94A3B8;">%s</p>
                          <div style="background-color:#071326;border:1px solid #0284C7;border-radius:12px;padding:18px;text-align:center;margin-bottom:22px;">
                            <span style="font-family:monospace;font-size:28px;font-weight:800;letter-spacing:6px;color:#38BDF8;">%s</span>
                          </div>
                          <p style="margin:0;font-size:12px;line-height:1.5;color:#64748B;">%s</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """.formatted(heading, greeting, bodyText, highlightBox, footerNote);
    }

    private static String escapeHtml(String input) {
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
