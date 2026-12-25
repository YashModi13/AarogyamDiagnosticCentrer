package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import com.aarogyam.model.Booking;
import com.aarogyam.model.CustomerNotification;
import com.aarogyam.model.MessagingConfig;
import com.aarogyam.repo.BookingRepository;
import com.aarogyam.repo.CustomerNotificationRepository;
import com.aarogyam.repo.MessagingConfigRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class BusinessAutoSenderService {
    public record SendOutcome(boolean sent, String state, String infoOrError) {}

    private final MessagingConfigRepository configRepo;
    private final CustomerNotificationRepository notifications;
    private final BookingRepository bookings;
    private final AppProperties props;
    private final ObjectMapper json;
    private final MessageDispatchLogService dispatchLog;
    private final EmailNotificationService emailService;
    private final MessageTemplateService templateService;
    private final HttpClient http;

    public BusinessAutoSenderService(
            MessagingConfigRepository configRepo,
            CustomerNotificationRepository notifications,
            BookingRepository bookings,
            AppProperties props,
            ObjectMapper json,
            MessageDispatchLogService dispatchLog,
            EmailNotificationService emailService,
            MessageTemplateService templateService) {
        this.configRepo = configRepo;
        this.notifications = notifications;
        this.bookings = bookings;
        this.props = props;
        this.json = json;
        this.dispatchLog = dispatchLog;
        this.emailService = emailService;
        this.templateService = templateService;
        long timeoutMs = Math.max(2000L, props.getMail().getHttpTimeoutMs());
        this.http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(timeoutMs))
                .build();
    }

    public MessagingConfig currentConfig() {
        return configRepo.findById(1L).orElseGet(() -> {
            MessagingConfig c = new MessagingConfig();
            c.setId(1L);
            return c;
        });
    }

    /** Automatically sends WhatsApp & SMS from the central Business Mobile Number configured in admin.messaging_config. */
    public void autoDispatch(Booking booking, CustomerNotification notif) {
        autoDispatch(booking, notif, "BOOKING_ALERT", "SYSTEM");
    }

    public void autoDispatch(Booking booking, CustomerNotification notif, String category, String triggeredBy) {
        MessagingConfig cfg = currentConfig();
        String recipient10 = clean10(notif.getPhone());
        String fullPhone = props.getWhatsappCountryCode() + recipient10;
        String waProvider = nz(cfg.getWhatsappProvider()).isBlank() ? "NONE" : cfg.getWhatsappProvider().trim().toUpperCase();
        String smsProvider = nz(cfg.getSmsProvider()).isBlank() ? "NONE" : cfg.getSmsProvider().trim().toUpperCase();

        if (!cfg.isAutoSendEnabled()) {
            String reason = "Auto-send disabled in Business Setup";
            applyState(booking, notif, "WHATSAPP", false, "DISABLED", reason, cfg.getBusinessPhone());
            applyState(booking, notif, "SMS", false, "DISABLED", reason, cfg.getBusinessPhone());
            dispatchLog.record("WHATSAPP", waProvider, category, "+" + fullPhone, notif.getPatientName(),
                    notif.getTitle(), notif.getMessage(), "SKIPPED", reason, null, "BOOKING", notif.getBookingId(), triggeredBy);
            dispatchLog.record("SMS", smsProvider, category, "+" + fullPhone, notif.getPatientName(),
                    notif.getTitle(), notif.getMessage(), "SKIPPED", reason, null, "BOOKING", notif.getBookingId(), triggeredBy);
            savePair(booking, notif);
            return;
        }

        CustomerNotification waCopy = renderChannelCopy(notif, "WHATSAPP");
        SendOutcome wa = sendWhatsapp(cfg, booking, waCopy, fullPhone);
        applyState(booking, notif, "WHATSAPP", wa.sent(), wa.state(), wa.infoOrError(), cfg.getBusinessPhone());
        dispatchLog.record("WHATSAPP", waProvider, category, "+" + fullPhone, notif.getPatientName(),
                notif.getTitle(), waCopy.getMessage(), mapLogStatus(wa),
                wa.sent() ? null : wa.infoOrError(),
                wa.sent() ? wa.infoOrError() : null,
                "BOOKING", notif.getBookingId(), triggeredBy);

        CustomerNotification smsCopy = renderChannelCopy(notif, "SMS");
        SendOutcome sms = sendSms(cfg, booking, smsCopy, recipient10, fullPhone);
        applyState(booking, notif, "SMS", sms.sent(), sms.state(), sms.infoOrError(), cfg.getBusinessPhone());
        dispatchLog.record("SMS", smsProvider, category, "+" + fullPhone, notif.getPatientName(),
                notif.getTitle(), smsCopy.getMessage(), mapLogStatus(sms),
                sms.sent() ? null : sms.infoOrError(),
                sms.sent() ? sms.infoOrError() : null,
                "BOOKING", notif.getBookingId(), triggeredBy);

        savePair(booking, notif);
    }

    public Map<String, Object> sendTest(String phone, String email, String customMessage, String triggeredBy) {
        MessagingConfig cfg = currentConfig();
        String recipient10 = clean10(phone);
        String fullPhone = props.getWhatsappCountryCode() + recipient10;
        String text = customMessage != null && !customMessage.isBlank()
                ? customMessage.trim()
                : "Test alert from " + nz(cfg.getBusinessLabel()) + " (Business No: +" + nz(cfg.getBusinessPhone()) + ").";

        Booking dummyBooking = new Booking();
        dummyBooking.setPatientName("Test Patient");
        dummyBooking.setPhone(recipient10);
        dummyBooking.setStatus("CONFIRMED");

        CustomerNotification dummyNotif = new CustomerNotification();
        dummyNotif.setBookingId(0L);
        dummyNotif.setPhone(recipient10);
        dummyNotif.setPatientName("Test Patient");
        dummyNotif.setStatus("CONFIRMED");
        dummyNotif.setTitle("Test Message");
        dummyNotif.setMessage(text);

        String waProvider = nz(cfg.getWhatsappProvider()).isBlank() ? "NONE" : cfg.getWhatsappProvider().trim().toUpperCase();
        String smsProvider = nz(cfg.getSmsProvider()).isBlank() ? "NONE" : cfg.getSmsProvider().trim().toUpperCase();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("businessPhone", cfg.getBusinessPhone());
        result.put("to", recipient10.length() == 10 ? ("+" + fullPhone) : (email != null ? email.trim() : ""));

        if (recipient10.length() == 10) {
            SendOutcome wa = sendWhatsapp(cfg, dummyBooking, dummyNotif, fullPhone);
            dispatchLog.record("WHATSAPP", waProvider, "TEST", "+" + fullPhone, "Test Recipient",
                    "Test Message", text, mapLogStatus(wa),
                    wa.sent() ? null : wa.infoOrError(),
                    wa.sent() ? wa.infoOrError() : null,
                    "TEST", null, triggeredBy);
            result.put("whatsapp", Map.of("sent", wa.sent(), "state", wa.state(), "provider", waProvider, "detail", wa.infoOrError()));

            SendOutcome sms = sendSms(cfg, dummyBooking, dummyNotif, recipient10, fullPhone);
            dispatchLog.record("SMS", smsProvider, "TEST", "+" + fullPhone, "Test Recipient",
                    "Test Message", text, mapLogStatus(sms),
                    sms.sent() ? null : sms.infoOrError(),
                    sms.sent() ? sms.infoOrError() : null,
                    "TEST", null, triggeredBy);
            result.put("sms", Map.of("sent", sms.sent(), "state", sms.state(), "provider", smsProvider, "detail", sms.infoOrError()));
        } else {
            result.put("whatsapp", Map.of("sent", false, "state", "SKIPPED", "provider", waProvider, "detail", "Enter a valid 10-digit mobile number to test WhatsApp"));
            result.put("sms", Map.of("sent", false, "state", "SKIPPED", "provider", smsProvider, "detail", "Enter a valid 10-digit mobile number to test SMS"));
        }

        if (email != null && !email.isBlank()) {
            result.put("email", emailService.sendTestEmail(email.trim(), "Aarogyam Test Notification", text, triggeredBy));
        }
        return result;
    }

    public boolean isWhatsappConfigured() {
        MessagingConfig cfg = currentConfig();
        String provider = nz(cfg.getWhatsappProvider()).toUpperCase();
        return switch (provider) {
            case "BREVO_WHATSAPP" -> (!nz(cfg.getWhatsappApiToken()).isBlank() || !nz(props.getMail().getBrevo().getApiKey()).isBlank())
                    && !nz(props.getMail().getBrevo().getWhatsappApiUrl()).isBlank()
                    && (!nz(cfg.getWhatsappPhoneNumberId()).isBlank()
                        || !nz(props.getMail().getBrevo().getWhatsappSenderNumber()).isBlank()
                        || !nz(cfg.getBusinessPhone()).isBlank());
            case "META_CLOUD_API" -> !nz(cfg.getWhatsappPhoneNumberId()).isBlank() && !nz(cfg.getWhatsappApiToken()).isBlank();
            case "CUSTOM_WEBHOOK" -> !nz(cfg.getWhatsappWebhookUrl()).isBlank();
            default -> false;
        };
    }

    public boolean isSmsConfigured() {
        MessagingConfig cfg = currentConfig();
        String provider = nz(cfg.getSmsProvider()).toUpperCase();
        return switch (provider) {
            case "BREVO_SMS" -> (!nz(cfg.getSmsGatewayToken()).isBlank() || !nz(props.getMail().getBrevo().getApiKey()).isBlank())
                    && !nz(props.getMail().getBrevo().getSmsApiUrl()).isBlank();
            case "ANDROID_SMS_GATEWAY", "CUSTOM_WEBHOOK" -> !nz(cfg.getSmsGatewayUrl()).isBlank();
            case "FAST2SMS" -> !nz(cfg.getSmsGatewayToken()).isBlank();
            default -> false;
        };
    }

    /** Sends a login 2FA OTP via SMS or WHATSAPP and logs it with masked OTP digits. */
    public void sendLoginOtpViaChannel(String channel, AdminUser user, String otp, int expireMinutes) {
        MessagingConfig cfg = currentConfig();
        String ch = "WHATSAPP".equalsIgnoreCase(channel) ? "WHATSAPP" : "SMS";
        String recipient10 = clean10(user.getPhone());
        if (recipient10.length() != 10) {
            throw new IllegalStateException("No valid 10-digit mobile number is saved on your account for " + ch + " OTP.");
        }
        String fullPhone = props.getWhatsappCountryCode() + recipient10;
        String brand = !nz(props.getMail().getFromName()).isBlank() ? nz(props.getMail().getFromName()) : "Aarogyam Diagnostic Centre";
        String subject = brand + " — Login Verification OTP";
        String fallbackText = "Your " + brand + " login OTP is " + otp + ". Valid for " + expireMinutes + " minutes. Do not share this code with anyone.";
        var rendered = templateService.render(
                "WHATSAPP".equals(ch) ? "LOGIN_OTP_WHATSAPP" : "LOGIN_OTP_SMS",
                Map.of(
                        "brand", brand,
                        "fullName", !nz(user.getFullName()).isBlank() ? nz(user.getFullName()) : "Staff Member",
                        "otp", otp,
                        "expireMinutes", String.valueOf(expireMinutes)),
                false,
                subject,
                fallbackText);
        String realText = rendered.body();
        String maskedText = "2FA Login Verification OTP (******) sent via " + ch + " to +" + fullPhone + ". Valid for " + expireMinutes + " minutes.";

        CustomerNotification dummyNotif = new CustomerNotification();
        dummyNotif.setBookingId(0L);
        dummyNotif.setPhone(recipient10);
        dummyNotif.setPatientName(nz(user.getFullName()));
        dummyNotif.setStatus("LOGIN_OTP");
        dummyNotif.setTitle(subject);
        dummyNotif.setMessage(realText);

        String provider = "WHATSAPP".equals(ch)
                ? (nz(cfg.getWhatsappProvider()).isBlank() ? "NONE" : nz(cfg.getWhatsappProvider()).toUpperCase())
                : (nz(cfg.getSmsProvider()).isBlank() ? "NONE" : nz(cfg.getSmsProvider()).toUpperCase());

        SendOutcome out = "WHATSAPP".equals(ch)
                ? sendWhatsapp(cfg, null, dummyNotif, fullPhone)
                : sendSms(cfg, null, dummyNotif, recipient10, fullPhone);

        dispatchLog.record(ch, provider, "LOGIN_OTP", "+" + fullPhone, user.getFullName(),
                subject, maskedText, mapLogStatus(out),
                out.sent() ? null : out.infoOrError(),
                out.sent() ? out.infoOrError() : null,
                "AUTH", user.getId(), "SYSTEM");

        if (!out.sent()) {
            throw new IllegalStateException(out.infoOrError());
        }
    }

    private SendOutcome sendWhatsapp(MessagingConfig cfg, Booking b, CustomerNotification n, String fullPhone) {
        String provider = cfg.getWhatsappProvider() != null ? cfg.getWhatsappProvider().trim().toUpperCase() : "NONE";
        if ("NONE".equals(provider) || provider.isBlank()) {
            return new SendOutcome(false, "NOT_CONFIGURED", "Connect Brevo WhatsApp, Meta WhatsApp Cloud API or Webhook in Business Auto-Sender Setup");
        }
        try {
            if ("BREVO_WHATSAPP".equals(provider)) {
                AppProperties.Mail.BrevoConfig brevo = props.getMail().getBrevo();
                String apiKey = !nz(cfg.getWhatsappApiToken()).isBlank() ? nz(cfg.getWhatsappApiToken()) : nz(brevo.getApiKey());
                if (apiKey.isBlank() || nz(brevo.getWhatsappApiUrl()).isBlank()) {
                    return new SendOutcome(false, "NOT_CONFIGURED", "Missing BREVO_API_KEY or BREVO_WHATSAPP_API_URL");
                }
                String senderNumber = !nz(cfg.getWhatsappPhoneNumberId()).isBlank()
                        ? nz(cfg.getWhatsappPhoneNumberId())
                        : (!nz(brevo.getWhatsappSenderNumber()).isBlank() ? nz(brevo.getWhatsappSenderNumber()) : nz(cfg.getBusinessPhone()));
                senderNumber = senderNumber.replaceAll("\\D", "");
                if (senderNumber.isBlank()) {
                    return new SendOutcome(false, "NOT_CONFIGURED", "Missing Brevo WhatsApp Sender Number");
                }
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("senderNumber", senderNumber);
                payload.put("contactNumbers", List.of(fullPhone));
                long templateId = parseTemplateId(cfg.getWhatsappTemplateName(), brevo.getWhatsappTemplateId());
                if (templateId > 0) {
                    payload.put("templateId", templateId);
                    payload.put("params", Map.of(
                            "patientName", nz(n.getPatientName()),
                            "bookingId", "#" + nz(String.valueOf(n.getBookingId())),
                            "status", nz(n.getStatus()),
                            "message", nz(n.getMessage())));
                } else {
                    payload.put("text", nz(n.getMessage()));
                }
                return postJson(brevo.getWhatsappApiUrl(), payload, Map.of("api-key", apiKey, "Accept", "application/json"));
            }
            if ("META_CLOUD_API".equals(provider)) {
                String phoneId = nz(cfg.getWhatsappPhoneNumberId());
                String token = nz(cfg.getWhatsappApiToken());
                if (phoneId.isBlank() || token.isBlank()) {
                    return new SendOutcome(false, "NOT_CONFIGURED", "Missing Meta Phone Number ID or Access Token");
                }
                String url = props.getMetaWhatsappApiUrl() + "/" + phoneId + "/messages";
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("messaging_product", "whatsapp");
                payload.put("recipient_type", "individual");
                payload.put("to", fullPhone);
                if (cfg.getWhatsappTemplateName() != null && !cfg.getWhatsappTemplateName().isBlank()) {
                    payload.put("type", "template");
                    payload.put("template", Map.of(
                            "name", cfg.getWhatsappTemplateName().trim(),
                            "language", Map.of("code", nz(cfg.getWhatsappTemplateLang()).isBlank() ? "en" : cfg.getWhatsappTemplateLang().trim()),
                            "components", List.of(Map.of(
                                    "type", "body",
                                    "parameters", List.of(
                                            Map.of("type", "text", "text", nz(n.getPatientName())),
                                            Map.of("type", "text", "text", "#" + nz(String.valueOf(n.getBookingId()))),
                                            Map.of("type", "text", "text", nz(n.getStatus())),
                                            Map.of("type", "text", "text", nz(n.getMessage()))
                                    )))));
                } else {
                    payload.put("type", "text");
                    payload.put("text", Map.of("preview_url", false, "body", nz(n.getMessage())));
                }
                return postJson(url, payload, Map.of("Authorization", "Bearer " + token));
            }
            if ("CUSTOM_WEBHOOK".equals(provider)) {
                String url = nz(cfg.getWhatsappWebhookUrl());
                if (url.isBlank()) {
                    return new SendOutcome(false, "NOT_CONFIGURED", "Missing Business WhatsApp Webhook URL");
                }
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("businessPhone", cfg.getBusinessPhone());
                payload.put("from", cfg.getBusinessPhone());
                payload.put("to", fullPhone);
                payload.put("phone", n.getPhone());
                payload.put("bookingId", n.getBookingId());
                payload.put("patientName", n.getPatientName());
                payload.put("status", n.getStatus());
                payload.put("message", n.getMessage());
                Map<String, String> headers = new LinkedHashMap<>();
                if (cfg.getWhatsappApiToken() != null && !cfg.getWhatsappApiToken().isBlank()) {
                    headers.put("Authorization", "Bearer " + cfg.getWhatsappApiToken().trim());
                }
                return postJson(url, payload, headers);
            }
            return new SendOutcome(false, "NOT_CONFIGURED", "Unsupported WhatsApp provider: " + provider);
        } catch (Exception ex) {
            return new SendOutcome(false, "FAILED", truncate(ex.getMessage()));
        }
    }

    private SendOutcome sendSms(MessagingConfig cfg, Booking b, CustomerNotification n, String phone10, String fullPhone) {
        String provider = cfg.getSmsProvider() != null ? cfg.getSmsProvider().trim().toUpperCase() : "NONE";
        if ("NONE".equals(provider) || provider.isBlank()) {
            return new SendOutcome(false, "NOT_CONFIGURED", "Connect Brevo SMS, Android SIM Gateway or Fast2SMS in Business Auto-Sender Setup");
        }
        try {
            if ("BREVO_SMS".equals(provider)) {
                AppProperties.Mail.BrevoConfig brevo = props.getMail().getBrevo();
                String apiKey = !nz(cfg.getSmsGatewayToken()).isBlank() ? nz(cfg.getSmsGatewayToken()) : nz(brevo.getApiKey());
                if (apiKey.isBlank() || nz(brevo.getSmsApiUrl()).isBlank()) {
                    return new SendOutcome(false, "NOT_CONFIGURED", "Missing BREVO_API_KEY or BREVO_SMS_API_URL");
                }
                String sender = !nz(cfg.getSmsSenderId()).isBlank() ? nz(cfg.getSmsSenderId()) : nz(brevo.getSmsSender());
                if (sender.isBlank()) sender = "Aarogyam";
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("sender", sender.length() > 11 ? sender.substring(0, 11) : sender);
                payload.put("recipient", "+" + fullPhone);
                payload.put("content", nz(n.getMessage()));
                payload.put("type", "transactional");
                return postJson(brevo.getSmsApiUrl(), payload, Map.of("api-key", apiKey, "Accept", "application/json"));
            }
            if ("ANDROID_SMS_GATEWAY".equals(provider)) {
                String url = nz(cfg.getSmsGatewayUrl());
                if (url.isBlank()) {
                    return new SendOutcome(false, "NOT_CONFIGURED", "Missing Android SIM Gateway URL");
                }
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("textMessage", Map.of("text", nz(n.getMessage())));
                payload.put("phoneNumbers", List.of("+" + fullPhone));
                payload.put("message", nz(n.getMessage()));
                payload.put("to", "+" + fullPhone);
                payload.put("fromBusinessPhone", cfg.getBusinessPhone());
                Map<String, String> headers = new LinkedHashMap<>();
                String tok = nz(cfg.getSmsGatewayToken());
                if (!tok.isBlank()) {
                    if (tok.contains(":") && !tok.startsWith("Bearer ")) {
                        String b64 = Base64.getEncoder().encodeToString(tok.getBytes(StandardCharsets.UTF_8));
                        headers.put("Authorization", "Basic " + b64);
                    } else {
                        headers.put("Authorization", tok.startsWith("Bearer ") ? tok : "Bearer " + tok);
                    }
                }
                return postJson(url, payload, headers);
            }
            if ("FAST2SMS".equals(provider)) {
                String tok = nz(cfg.getSmsGatewayToken());
                if (tok.isBlank()) {
                    return new SendOutcome(false, "NOT_CONFIGURED", "Missing Fast2SMS API Key");
                }
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("route", "q");
                payload.put("message", nz(n.getMessage()));
                payload.put("numbers", phone10);
                if (cfg.getSmsSenderId() != null && !cfg.getSmsSenderId().isBlank()) {
                    payload.put("sender_id", cfg.getSmsSenderId().trim());
                }
                return postJson(props.getFast2smsApiUrl(), payload, Map.of("authorization", tok));
            }
            if ("CUSTOM_WEBHOOK".equals(provider)) {
                String url = nz(cfg.getSmsGatewayUrl());
                if (url.isBlank()) {
                    return new SendOutcome(false, "NOT_CONFIGURED", "Missing SMS Webhook URL");
                }
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("businessPhone", cfg.getBusinessPhone());
                payload.put("to", "+" + fullPhone);
                payload.put("phone", phone10);
                payload.put("bookingId", n.getBookingId());
                payload.put("patientName", n.getPatientName());
                payload.put("status", n.getStatus());
                payload.put("message", n.getMessage());
                Map<String, String> headers = new LinkedHashMap<>();
                if (cfg.getSmsGatewayToken() != null && !cfg.getSmsGatewayToken().isBlank()) {
                    headers.put("Authorization", "Bearer " + cfg.getSmsGatewayToken().trim());
                }
                return postJson(url, payload, headers);
            }
            return new SendOutcome(false, "NOT_CONFIGURED", "Unsupported SMS provider: " + provider);
        } catch (Exception ex) {
            return new SendOutcome(false, "FAILED", truncate(ex.getMessage()));
        }
    }

    private SendOutcome postJson(String url, Map<String, Object> payload, Map<String, String> headers) throws Exception {
        String body = json.writeValueAsString(payload);
        long timeoutMs = Math.max(2000L, props.getMail().getHttpTimeoutMs());
        HttpRequest.Builder req = HttpRequest.newBuilder()
                .uri(URI.create(url.trim()))
                .timeout(Duration.ofMillis(timeoutMs))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body));
        headers.forEach(req::header);
        HttpResponse<String> resp = http.send(req.build(), HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
            return new SendOutcome(true, "AUTO_SENT", "HTTP " + resp.statusCode() + (nz(resp.body()).isBlank() ? "" : " " + truncate(resp.body())));
        }
        return new SendOutcome(false, "FAILED", friendlyProviderError(resp.statusCode(), resp.body()));
    }

    private static String friendlyProviderError(int statusCode, String rawBody) {
        String body = rawBody != null ? rawBody : "";
        String lower = body.toLowerCase();
        if (lower.contains("sms sending status is not yet activated")) {
            return "HTTP " + statusCode + ": Brevo SMS is not activated on your account yet. Contact Brevo Support (contact@sendinblue.com) to activate SMS + add credits, or switch SMS to Fast2SMS / Android SIM Gateway.";
        }
        if (statusCode == 401 && lower.contains("key not found")) {
            return "HTTP 401: Invalid API key override saved. Click Clear next to API Key Override to reuse Render BREVO_API_KEY.";
        }
        if (lower.contains("not enough credit") || lower.contains("insufficient credit")) {
            return "HTTP " + statusCode + ": Insufficient provider credits. Top up credits in your provider dashboard or switch provider.";
        }
        return "HTTP " + statusCode + ": " + truncate(body);
    }

    private void applyState(
            Booking b, CustomerNotification n, String ch, boolean sent, String state, String infoOrError, String businessPhone) {
        LocalDateTime now = LocalDateTime.now();
        String by = sent ? ("BUSINESS AUTO (" + nz(businessPhone) + ")") : null;
        if ("WHATSAPP".equals(ch)) {
            if (b != null) {
                b.setWhatsappSent(sent);
                b.setWhatsappSentStatus(sent ? b.getStatus() : b.getWhatsappSentStatus());
                b.setWhatsappSentAt(sent ? now : null);
                b.setWhatsappSentBy(by);
                b.setWhatsappDeliveryState(state);
                b.setWhatsappError(sent ? null : truncate(infoOrError));
            }
            if (n != null) {
                n.setWhatsappSent(sent);
                n.setWhatsappSentAt(sent ? now : null);
                n.setWhatsappSentBy(by);
                n.setWhatsappDeliveryState(state);
                n.setWhatsappError(sent ? null : truncate(infoOrError));
            }
        } else {
            if (b != null) {
                b.setSmsSent(sent);
                b.setSmsSentStatus(sent ? b.getStatus() : b.getSmsSentStatus());
                b.setSmsSentAt(sent ? now : null);
                b.setSmsSentBy(by);
                b.setSmsDeliveryState(state);
                b.setSmsError(sent ? null : truncate(infoOrError));
            }
            if (n != null) {
                n.setSmsSent(sent);
                n.setSmsSentAt(sent ? now : null);
                n.setSmsSentBy(by);
                n.setSmsDeliveryState(state);
                n.setSmsError(sent ? null : truncate(infoOrError));
            }
        }
    }

    private CustomerNotification renderChannelCopy(CustomerNotification source, String channel) {
        if (source == null || "LOGIN_OTP".equalsIgnoreCase(source.getStatus())) return source;
        String status = nz(source.getStatus()).toUpperCase();
        String tplCode = "REPORT_READY".equals(status)
                ? ("WHATSAPP".equals(channel) ? "REPORT_READY_WHATSAPP" : "REPORT_READY_SMS")
                : ("WHATSAPP".equals(channel) ? "BOOKING_ALERT_WHATSAPP" : "BOOKING_ALERT_SMS");
        String brand = !nz(props.getMail().getFromName()).isBlank()
                ? nz(props.getMail().getFromName()) : "Aarogyam Diagnostic Centre";
        var rendered = templateService.render(
                tplCode,
                Map.of(
                        "brand", brand,
                        "bookingId", source.getBookingId() != null ? String.valueOf(source.getBookingId()) : "",
                        "status", status,
                        "patientName", !nz(source.getPatientName()).isBlank() ? nz(source.getPatientName()) : "Customer",
                        "title", nz(source.getTitle()),
                        "message", nz(source.getMessage())),
                false,
                nz(source.getTitle()),
                nz(source.getMessage()));
        CustomerNotification copy = new CustomerNotification();
        copy.setBookingId(source.getBookingId());
        copy.setPhone(source.getPhone());
        copy.setPatientName(source.getPatientName());
        copy.setStatus(source.getStatus());
        copy.setTitle(rendered.subject());
        copy.setMessage(rendered.body());
        return copy;
    }

    private void savePair(Booking b, CustomerNotification n) {
        if (n != null) notifications.save(n);
        if (b != null && b.getId() != null) bookings.save(b);
    }

    private static String mapLogStatus(SendOutcome o) {
        if (o.sent()) return "SENT";
        if ("NOT_CONFIGURED".equalsIgnoreCase(o.state())) return "NOT_CONFIGURED";
        if ("DISABLED".equalsIgnoreCase(o.state())) return "SKIPPED";
        return "FAILED";
    }

    private static long parseTemplateId(String cfgValue, long propDefault) {
        if (cfgValue != null && !cfgValue.isBlank()) {
            try {
                return Long.parseLong(cfgValue.trim());
            } catch (NumberFormatException ignored) {}
        }
        return propDefault > 0 ? propDefault : 0L;
    }

    private static String clean10(String phone) {
        String digits = phone == null ? "" : phone.replaceAll("\\D", "");
        if (digits.length() > 10) return digits.substring(digits.length() - 10);
        return digits;
    }

    private static String truncate(String s) {
        if (s == null) return "";
        String t = s.replaceAll("\\s+", " ").trim();
        return t.length() > 380 ? t.substring(0, 380) : t;
    }

    private static String nz(String v) { return v != null ? v.trim() : ""; }
}
