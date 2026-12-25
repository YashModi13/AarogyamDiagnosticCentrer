package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import com.aarogyam.model.Booking;
import com.aarogyam.model.CustomerNotification;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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
 * HTML email sender supporting HTTPS transactional APIs (Brevo, Resend — port 443, works on Render Free Tier)
 * and standard SMTP (Gmail — localhost / paid instances). All settings come from application.properties.
 * Every dispatch request is permanently recorded in admin.message_dispatch_log.
 */
@Service
public class EmailNotificationService {
    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);
    private static final Pattern EMAIL_RE = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final AppProperties props;
    private final ObjectMapper objectMapper;
    private final MessageDispatchLogService dispatchLog;
    private final MessageTemplateService templateService;
    private final HttpClient httpClient;
    private final ExecutorService executor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "aarogyam-mailer");
        t.setDaemon(true);
        return t;
    });

    public EmailNotificationService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            AppProperties props,
            ObjectMapper objectMapper,
            MessageDispatchLogService dispatchLog,
            MessageTemplateService templateService) {
        this.mailSenderProvider = mailSenderProvider;
        this.props = props;
        this.objectMapper = objectMapper;
        this.dispatchLog = dispatchLog;
        this.templateService = templateService;
        long timeoutMs = Math.max(2000L, props.getMail().getHttpTimeoutMs());
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(timeoutMs))
                .build();
    }

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }

    public void sendBookingStatusEmail(Booking booking, CustomerNotification notif) {
        if (booking == null || notif == null) return;
        String to = booking.getEmail() != null ? booking.getEmail().trim() : "";
        if (!isValidEmail(to)) return;
        String brand = brandName();
        Map<String, String> vars = Map.of(
                "brand", brand,
                "title", notif.getTitle() != null ? notif.getTitle() : "",
                "patientName", booking.getPatientName() != null ? booking.getPatientName() : "Customer",
                "bookingId", booking.getId() != null ? String.valueOf(booking.getId()) : "",
                "status", notif.getStatus() != null ? notif.getStatus() : "",
                "message", notif.getMessage() != null ? notif.getMessage() : "");
        String status = notif.getStatus() != null ? notif.getStatus().trim().toUpperCase() : "";
        String tplCode = "REPORT_READY".equals(status) ? "REPORT_READY_EMAIL" : "BOOKING_ALERT_EMAIL";
        var rendered = templateService.render(
                tplCode,
                vars,
                true,
                notif.getTitle(),
                buildHtml(brand, notif.getTitle(), notif.getMessage()));
        sendAsyncRendered(to, booking.getPatientName(), rendered.subject(), notif.getMessage(), rendered.body(),
                "BOOKING_ALERT", "BOOKING", booking.getId(), "SYSTEM");
    }

    public void sendStaffAlertEmail(AdminUser recipient, String category, String title, String message) {
        if (recipient == null) return;
        String to = recipient.getUsername() != null ? recipient.getUsername().trim() : "";
        if (!isValidEmail(to)) return;
        if (!shouldEmailStaffCategory(category)) return;
        String brand = brandName();
        Map<String, String> vars = Map.of(
                "brand", brand,
                "fullName", recipient.getFullName() != null ? recipient.getFullName() : "Staff Member",
                "category", category != null ? category : "SYSTEM",
                "title", title != null ? title : "",
                "message", message != null ? message : "");
        var rendered = templateService.render(
                "STAFF_ALERT_EMAIL",
                vars,
                true,
                title,
                buildHtml(brand, title, message));
        sendAsyncRendered(to, recipient.getFullName(), rendered.subject(), message, rendered.body(),
                "STAFF_ALERT", "STAFF_USER", recipient.getId(), "SYSTEM");
    }

    /** Sends a login 2FA OTP email synchronously using DB template LOGIN_OTP_EMAIL; masks OTP in logs. */
    public void sendLoginOtpEmail(String toEmail, String fullName, String otp, int expireMinutes) {
        AppProperties.Mail cfg = props.getMail();
        String fromName = brandName();
        String safeName = fullName != null && !fullName.isBlank() ? fullName : "Staff Member";
        Map<String, String> vars = Map.of(
                "brand", fromName,
                "fullName", safeName,
                "otp", otp,
                "expireMinutes", String.valueOf(expireMinutes));
        String fallbackHtml = "<div style=\"font-family:Arial,sans-serif;max-width:520px;margin:0 auto;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden\">"
                + "<div style=\"background:#2B248C;color:#FFFFFF;padding:18px 22px;font-size:17px;font-weight:700\">" + escapeHtml(fromName) + "</div>"
                + "<div style=\"padding:24px 22px;color:#0F172A;line-height:1.5\">"
                + "<p>Hello <strong>" + escapeHtml(safeName) + "</strong>,</p>"
                + "<p>Your login verification OTP is: <strong style=\"font-size:24px;letter-spacing:6px\">" + escapeHtml(otp) + "</strong></p>"
                + "<p>Expires in <strong>" + expireMinutes + " minutes</strong>.</p></div></div>";
        var rendered = templateService.render(
                "LOGIN_OTP_EMAIL",
                vars,
                true,
                fromName + " — Your Login Verification Code",
                fallbackHtml);
        String subject = rendered.subject();
        String maskedBody = "2FA Login Verification OTP (******) sent to " + toEmail.trim()
                + ". Valid for " + expireMinutes + " minutes.";
        String provider = resolveProvider(cfg);

        if (!cfg.isEnabled()) {
            String err = "Email service is disabled (app.mail.enabled=false).";
            dispatchLog.record("EMAIL", provider, "LOGIN_OTP", toEmail, fullName, subject, maskedBody,
                    "SKIPPED", err, null, "AUTH", null, "SYSTEM");
            throw new IllegalStateException(err);
        }
        String fromAddr = cfg.getFrom() != null ? cfg.getFrom().trim() : "";
        if (fromAddr.isEmpty()) {
            String err = "app.mail.from is not configured.";
            dispatchLog.record("EMAIL", provider, "LOGIN_OTP", toEmail, fullName, subject, maskedBody,
                    "NOT_CONFIGURED", err, null, "AUTH", null, "SYSTEM");
            throw new IllegalStateException(err);
        }

        try {
            String respInfo = sendNow(provider, cfg, fromAddr, fromName, toEmail.trim(), subject, rendered.body(), true);
            dispatchLog.record("EMAIL", provider, "LOGIN_OTP", toEmail, fullName, subject, maskedBody,
                    "SENT", null, respInfo, "AUTH", null, "SYSTEM");
            log.info("2FA login OTP email sent to {} via {}", toEmail, provider);
        } catch (IllegalStateException ex) {
            dispatchLog.record("EMAIL", provider, "LOGIN_OTP", toEmail, fullName, subject, maskedBody,
                    "FAILED", ex.getMessage(), null, "AUTH", null, "SYSTEM");
            throw ex;
        }
    }

    /** Sends a test email synchronously using DB template TEST_MESSAGE_EMAIL and records it in logs. */
    public Map<String, Object> sendTestEmail(String toEmail, String subject, String bodyText, String triggeredBy) {
        AppProperties.Mail cfg = props.getMail();
        String provider = resolveProvider(cfg);
        if (!isValidEmail(toEmail)) {
            return Map.of("sent", false, "state", "SKIPPED", "provider", provider, "detail", "Invalid or empty test email");
        }
        String fromAddr = cfg.getFrom() != null ? cfg.getFrom().trim() : "";
        String fromName = brandName();
        var rendered = templateService.render(
                "TEST_MESSAGE_EMAIL",
                Map.of("brand", fromName, "title", subject != null ? subject : "Test Notification", "message", bodyText != null ? bodyText : ""),
                true,
                subject,
                buildHtml(fromName, subject, bodyText));
        if (!cfg.isEnabled() || fromAddr.isEmpty()) {
            String reason = !cfg.isEnabled() ? "Email service disabled" : "app.mail.from not configured";
            dispatchLog.record("EMAIL", provider, "TEST", toEmail, "Test Recipient", rendered.subject(), bodyText,
                    "NOT_CONFIGURED", reason, null, "TEST", null, triggeredBy);
            return Map.of("sent", false, "state", "NOT_CONFIGURED", "provider", provider, "detail", reason);
        }
        try {
            String respInfo = sendNow(provider, cfg, fromAddr, fromName, toEmail.trim(), rendered.subject(), rendered.body(), true);
            dispatchLog.record("EMAIL", provider, "TEST", toEmail, "Test Recipient", rendered.subject(), bodyText,
                    "SENT", null, respInfo, "TEST", null, triggeredBy);
            return Map.of("sent", true, "state", "AUTO_SENT", "provider", provider, "detail", respInfo);
        } catch (Exception ex) {
            dispatchLog.record("EMAIL", provider, "TEST", toEmail, "Test Recipient", rendered.subject(), bodyText,
                    "FAILED", ex.getMessage(), null, "TEST", null, triggeredBy);
            return Map.of("sent", false, "state", "FAILED", "provider", provider, "detail", ex.getMessage());
        }
    }

    public void sendAsync(String to, String subject, String heading, String bodyText) {
        sendAsync(to, null, subject, heading, bodyText, "SYSTEM", null, null, "SYSTEM");
    }

    public void sendAsync(
            String to,
            String recipientName,
            String subject,
            String heading,
            String bodyText,
            String category,
            String entityType,
            Object entityId,
            String triggeredBy) {
        String html = buildHtml(brandName(), heading, bodyText);
        sendAsyncRendered(to, recipientName, subject != null ? subject : heading, bodyText, html,
                category, entityType, entityId, triggeredBy);
    }

    private void sendAsyncRendered(
            String to,
            String recipientName,
            String finalSubject,
            String plainLogBody,
            String html,
            String category,
            String entityType,
            Object entityId,
            String triggeredBy) {
        AppProperties.Mail cfg = props.getMail();
        String provider = resolveProvider(cfg);
        if (!cfg.isEnabled()) {
            dispatchLog.record("EMAIL", provider, category, to, recipientName, finalSubject, plainLogBody,
                    "SKIPPED", "Email service disabled (app.mail.enabled=false)", null, entityType, entityId, triggeredBy);
            return;
        }
        String fromAddr = cfg.getFrom() != null ? cfg.getFrom().trim() : "";
        String fromName = cfg.getFromName() != null ? cfg.getFromName().trim() : "";
        if (fromAddr.isEmpty()) {
            dispatchLog.record("EMAIL", provider, category, to, recipientName, finalSubject, plainLogBody,
                    "NOT_CONFIGURED", "app.mail.from is empty", null, entityType, entityId, triggeredBy);
            log.debug("Email skipped: app.mail.from is empty");
            return;
        }

        executor.submit(() -> {
            try {
                String respInfo = sendNow(provider, cfg, fromAddr, fromName, to, finalSubject, html, false);
                dispatchLog.record("EMAIL", provider, category, to, recipientName, finalSubject, plainLogBody,
                        "SENT", null, respInfo, entityType, entityId, triggeredBy);
                log.info("Notification email sent to {} via {} (subject: {})", to, provider, finalSubject);
            } catch (Exception ex) {
                dispatchLog.record("EMAIL", provider, category, to, recipientName, finalSubject, plainLogBody,
                        "FAILED", ex.getMessage(), null, entityType, entityId, triggeredBy);
                log.warn("Failed to send notification email to {} via {}: {}", to, provider, ex.getMessage());
            }
        });
    }

    private String brandName() {
        String n = props.getMail().getFromName();
        return n != null && !n.isBlank() ? n.trim() : "Aarogyam";
    }

    public String resolveProvider() {
        return resolveProvider(props.getMail());
    }

    public boolean isEmailConfigured() {
        AppProperties.Mail cfg = props.getMail();
        if (!cfg.isEnabled() || !hasText(cfg.getFrom())) return false;
        String provider = resolveProvider(cfg);
        return switch (provider) {
            case "brevo" -> hasText(cfg.getBrevo().getApiKey()) && hasText(cfg.getBrevo().getApiUrl());
            case "resend" -> hasText(cfg.getResend().getApiKey()) && hasText(cfg.getResend().getApiUrl());
            default -> mailSenderProvider.getIfAvailable() != null;
        };
    }

    private String resolveProvider(AppProperties.Mail cfg) {
        String configured = cfg.getProvider() != null ? cfg.getProvider().trim().toLowerCase() : "auto";
        if ("brevo".equals(configured) || "resend".equals(configured) || "smtp".equals(configured)) {
            return configured;
        }
        if (hasText(cfg.getBrevo().getApiKey())) return "brevo";
        if (hasText(cfg.getResend().getApiKey())) return "resend";
        return "smtp";
    }

    private String sendNow(
            String provider,
            AppProperties.Mail cfg,
            String fromAddr,
            String fromName,
            String to,
            String subject,
            String html,
            boolean strictForOtp) {
        return switch (provider) {
            case "brevo" -> sendViaBrevo(cfg.getBrevo(), cfg.getHttpTimeoutMs(), fromAddr, fromName, to, subject, html);
            case "resend" -> sendViaResend(cfg.getResend(), cfg.getHttpTimeoutMs(), fromAddr, fromName, to, subject, html);
            default -> sendViaSmtp(fromAddr, fromName, to, subject, html, strictForOtp);
        };
    }

    private String sendViaBrevo(
            AppProperties.Mail.HttpEmailProvider brevo,
            long timeoutMs,
            String fromAddr,
            String fromName,
            String to,
            String subject,
            String html) {
        if (!hasText(brevo.getApiKey()) || !hasText(brevo.getApiUrl())) {
            throw new IllegalStateException("Brevo API is not configured (set BREVO_API_KEY).");
        }
        Map<String, Object> sender = new LinkedHashMap<>();
        sender.put("email", fromAddr);
        if (hasText(fromName)) sender.put("name", fromName);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sender", sender);
        payload.put("to", List.of(Map.of("email", to)));
        payload.put("subject", subject);
        payload.put("htmlContent", html);

        return postJson(brevo.getApiUrl(), timeoutMs, Map.of("api-key", brevo.getApiKey().trim()), payload, "Brevo");
    }

    private String sendViaResend(
            AppProperties.Mail.HttpEmailProvider resend,
            long timeoutMs,
            String fromAddr,
            String fromName,
            String to,
            String subject,
            String html) {
        if (!hasText(resend.getApiKey()) || !hasText(resend.getApiUrl())) {
            throw new IllegalStateException("Resend API is not configured (set RESEND_API_KEY).");
        }
        String from = hasText(fromName) ? fromName + " <" + fromAddr + ">" : fromAddr;
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("from", from);
        payload.put("to", List.of(to));
        payload.put("subject", subject);
        payload.put("html", html);

        return postJson(
                resend.getApiUrl(),
                timeoutMs,
                Map.of("Authorization", "Bearer " + resend.getApiKey().trim()),
                payload,
                "Resend");
    }

    private String postJson(
            String url,
            long timeoutMs,
            Map<String, String> authHeaders,
            Map<String, Object> payload,
            String providerLabel) {
        try {
            String json = objectMapper.writeValueAsString(payload);
            HttpRequest.Builder req = HttpRequest.newBuilder()
                    .uri(URI.create(url.trim()))
                    .timeout(Duration.ofMillis(Math.max(2000L, timeoutMs)))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8));
            authHeaders.forEach(req::header);

            HttpResponse<String> resp = httpClient.send(req.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                log.error("{} email API returned HTTP {}: {}", providerLabel, resp.statusCode(), resp.body());
                throw new IllegalStateException("Could not send email via " + providerLabel + " API (HTTP " + resp.statusCode() + ").");
            }
            return "HTTP " + resp.statusCode() + (hasText(resp.body()) ? " " + truncate(resp.body(), 180) : "");
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(providerLabel + " email request was interrupted.");
        } catch (Exception ex) {
            log.error("Failed calling {} email API: {}", providerLabel, ex.getMessage());
            throw new IllegalStateException("Could not reach " + providerLabel + " email API.");
        }
    }

    private String sendViaSmtp(
            String fromAddr,
            String fromName,
            String to,
            String subject,
            String html,
            boolean strictForOtp) {
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            throw new IllegalStateException("Mail sender is not configured on the server.");
        }
        try {
            MimeMessage mime = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime, false, StandardCharsets.UTF_8.name());
            if (hasText(fromName)) {
                helper.setFrom(new InternetAddress(fromAddr, fromName, StandardCharsets.UTF_8.name()));
            } else {
                helper.setFrom(fromAddr);
            }
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            sender.send(mime);
            return "SMTP OK";
        } catch (Exception ex) {
            if (strictForOtp && isConnectionTimeout(ex)) {
                log.error("SMTP connection timed out sending 2FA OTP to {}: {}", to, ex.getMessage());
                throw new IllegalStateException(
                        "SMTP port is blocked or timed out on this server (Render Free Tier blocks ports 25/465/587). "
                                + "Configure BREVO_API_KEY or RESEND_API_KEY (HTTPS port 443) or set APP_TWO_FACTOR_ENABLED=false.");
            }
            log.error("Failed to send SMTP email to {}: {}", to, ex.getMessage());
            throw new IllegalStateException("Could not send OTP email. Verify SMTP/App Password or configure BREVO_API_KEY / RESEND_API_KEY.");
        }
    }

    private static boolean isConnectionTimeout(Throwable ex) {
        Throwable cur = ex;
        while (cur != null) {
            if (cur instanceof SocketTimeoutException) return true;
            String msg = cur.getMessage();
            if (msg != null && (msg.contains("timed out") || msg.contains("Couldn't connect to host"))) return true;
            cur = cur.getCause();
        }
        return false;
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

    private static boolean hasText(String s) {
        return s != null && !s.isBlank();
    }

    private static boolean isValidEmail(String s) {
        return s != null && EMAIL_RE.matcher(s).matches();
    }

    private static String truncate(String s, int max) {
        String t = s.replaceAll("\\s+", " ").trim();
        return t.length() > max ? t.substring(0, max) : t;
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
