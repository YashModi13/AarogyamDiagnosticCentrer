package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import com.aarogyam.model.Booking;
import com.aarogyam.model.CustomerNotification;
import jakarta.annotation.PreDestroy;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

/**
 * Asynchronous HTML email notification sender driven strictly by application.properties
 * (spring.mail.* and app.mail.*).
 */
@Service
public class EmailNotificationService {
    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);
    private static final Pattern EMAIL_RE = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final AppProperties props;
    private final ExecutorService executor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "aarogyam-mailer");
        t.setDaemon(true);
        return t;
    });

    public EmailNotificationService(ObjectProvider<JavaMailSender> mailSenderProvider, AppProperties props) {
        this.mailSenderProvider = mailSenderProvider;
        this.props = props;
    }

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }

    public void sendBookingStatusEmail(Booking booking, CustomerNotification notif) {
        if (booking == null || notif == null) return;
        String to = booking.getEmail() != null ? booking.getEmail().trim() : "";
        if (!isValidEmail(to)) return;
        sendAsync(to, notif.getTitle(), notif.getTitle(), notif.getMessage());
    }

    public void sendStaffAlertEmail(AdminUser recipient, String category, String title, String message) {
        if (recipient == null) return;
        String to = recipient.getUsername() != null ? recipient.getUsername().trim() : "";
        if (!isValidEmail(to)) return;
        if (!shouldEmailStaffCategory(category)) return;
        sendAsync(to, title, title, message);
    }

    /** Sends a login 2FA OTP email synchronously so delivery failures are reported cleanly to the caller. */
    public void sendLoginOtpEmail(String toEmail, String fullName, String otp, int expireMinutes) {
        AppProperties.Mail cfg = props.getMail();
        if (!cfg.isEnabled()) {
            throw new IllegalStateException("Email service is disabled (app.mail.enabled=false).");
        }
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            throw new IllegalStateException("Mail sender is not configured on the server.");
        }
        String fromAddr = cfg.getFrom() != null ? cfg.getFrom().trim() : "";
        String fromName = cfg.getFromName() != null ? cfg.getFromName().trim() : "Aarogyam";
        if (fromAddr.isEmpty()) {
            throw new IllegalStateException("app.mail.from is not configured.");
        }
        try {
            MimeMessage mime = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime, false, StandardCharsets.UTF_8.name());
            helper.setFrom(new InternetAddress(fromAddr, fromName, StandardCharsets.UTF_8.name()));
            helper.setTo(toEmail.trim());
            helper.setSubject(fromName + " — Login Verification OTP");
            String safeName = escapeHtml(fullName != null && !fullName.isBlank() ? fullName : "Staff Member");
            String safeBrand = escapeHtml(fromName);
            String html = "<div style=\"font-family:Arial,sans-serif;max-width:520px;margin:0 auto;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden\">"
                    + "<div style=\"background:#2B248C;color:#FFFFFF;padding:18px 22px;font-size:17px;font-weight:700\">" + safeBrand + "</div>"
                    + "<div style=\"padding:24px 22px;color:#0F172A;line-height:1.5\">"
                    + "<p style=\"margin:0 0 12px;font-size:14px\">Hello <strong>" + safeName + "</strong>,</p>"
                    + "<p style=\"margin:0 0 16px;font-size:14px;color:#334155\">Use this One-Time Password (OTP) to complete your staff portal sign-in:</p>"
                    + "<div style=\"text-align:center;margin:18px 0;padding:14px;background:#EEF2FF;border:1px dashed #4E47B5;border-radius:10px\">"
                    + "<span style=\"font-size:30px;font-weight:800;letter-spacing:8px;color:#2B248C\">" + escapeHtml(otp) + "</span>"
                    + "</div>"
                    + "<p style=\"margin:0 0 8px;font-size:13px;color:#475569\">This OTP expires in <strong>" + expireMinutes + " minutes</strong>. Do not share it with anyone.</p>"
                    + "<p style=\"margin:0;font-size:12px;color:#94A3B8\">If you did not request this sign-in, please change your password immediately.</p>"
                    + "</div></div>";
            helper.setText(html, true);
            sender.send(mime);
            log.info("2FA login OTP email sent to {}", toEmail);
        } catch (Exception ex) {
            log.error("Failed to send 2FA OTP email to {}: {}", toEmail, ex.getMessage());
            throw new IllegalStateException("Could not send OTP email. Verify Gmail SMTP / App Password settings.");
        }
    }

    public void sendAsync(String to, String subject, String heading, String bodyText) {
        AppProperties.Mail cfg = props.getMail();
        if (!cfg.isEnabled()) return;
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            log.debug("Email skipped: JavaMailSender bean unavailable");
            return;
        }
        String fromAddr = cfg.getFrom() != null ? cfg.getFrom().trim() : "";
        String fromName = cfg.getFromName() != null ? cfg.getFromName().trim() : "";
        if (fromAddr.isEmpty()) {
            log.debug("Email skipped: app.mail.from is empty");
            return;
        }

        executor.submit(() -> {
            try {
                MimeMessage mime = sender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(mime, false, StandardCharsets.UTF_8.name());
                if (!fromName.isEmpty()) {
                    helper.setFrom(new InternetAddress(fromAddr, fromName, StandardCharsets.UTF_8.name()));
                } else {
                    helper.setFrom(fromAddr);
                }
                helper.setTo(to);
                helper.setSubject(subject != null ? subject : heading);
                helper.setText(buildHtml(fromName, heading, bodyText), true);
                sender.send(mime);
                log.info("Notification email sent to {} (subject: {})", to, subject);
            } catch (Exception ex) {
                log.warn("Failed to send notification email to {}: {}", to, ex.getMessage());
            }
        });
    }

    private boolean shouldEmailStaffCategory(String category) {
        String raw = props.getMail().getNotifyStaffCategories();
        if (raw == null || raw.isBlank()) return false;
        Set<String> allowed = Arrays.stream(raw.split(","))
                .map(String::trim)
                .map(String::toUpperCase)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toSet());
        return allowed.contains(category != null ? category.trim().toUpperCase() : "");
    }

    private static boolean isValidEmail(String s) {
        return s != null && EMAIL_RE.matcher(s).matches();
    }

    private static String buildHtml(String brand, String heading, String bodyText) {
        String safeBrand = escapeHtml(brand != null && !brand.isBlank() ? brand : "Aarogyam");
        String safeHeading = escapeHtml(heading != null ? heading : "");
        String safeBody = escapeHtml(bodyText != null ? bodyText : "").replace("\n", "<br/>");
        return "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden\">"
                + "<div style=\"background:#2B248C;color:#FFFFFF;padding:16px 20px;font-size:16px;font-weight:700\">"
                + safeBrand
                + "</div>"
                + "<div style=\"padding:20px;color:#0F172A;line-height:1.5\">"
                + "<h3 style=\"margin:0 0 10px;font-size:16px;color:#0F172A\">" + safeHeading + "</h3>"
                + "<p style=\"margin:0;font-size:14px;color:#334155\">" + safeBody + "</p>"
                + "</div>"
                + "<div style=\"background:#F8FAFC;color:#64748B;padding:10px 20px;font-size:12px;border-top:1px solid #E2E8F0\">"
                + "This is an automated notification from " + safeBrand + "."
                + "</div></div>";
    }

    private static String escapeHtml(String s) {
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
