package com.aarogyam.web;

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
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    public BusinessAutoSenderService(
            MessagingConfigRepository configRepo,
            CustomerNotificationRepository notifications,
            BookingRepository bookings,
            AppProperties props,
            ObjectMapper json) {
        this.configRepo = configRepo;
        this.notifications = notifications;
        this.bookings = bookings;
        this.props = props;
        this.json = json;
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
        MessagingConfig cfg = currentConfig();
        if (!cfg.isAutoSendEnabled()) {
            applyState(booking, notif, "WHATSAPP", false, "DISABLED", "Auto-send disabled in Business Setup", cfg.getBusinessPhone());
            applyState(booking, notif, "SMS", false, "DISABLED", "Auto-send disabled in Business Setup", cfg.getBusinessPhone());
            savePair(booking, notif);
            return;
        }

        String recipient10 = clean10(notif.getPhone());
        String fullPhone = props.getWhatsappCountryCode() + recipient10;

        SendOutcome wa = sendWhatsapp(cfg, booking, notif, fullPhone);
        applyState(booking, notif, "WHATSAPP", wa.sent(), wa.state(), wa.infoOrError(), cfg.getBusinessPhone());

        SendOutcome sms = sendSms(cfg, booking, notif, recipient10, fullPhone);
        applyState(booking, notif, "SMS", sms.sent(), sms.state(), sms.infoOrError(), cfg.getBusinessPhone());

        savePair(booking, notif);
    }

    public Map<String, Object> sendTest(String phone, String customMessage) {
        MessagingConfig cfg = currentConfig();
        String recipient10 = clean10(phone);
        String fullPhone = props.getWhatsappCountryCode() + recipient10;

        Booking dummyBooking = new Booking();
        dummyBooking.setPatientName("Test Patient");
        dummyBooking.setPhone(recipient10);
        dummyBooking.setStatus("CONFIRMED");

        CustomerNotification dummyNotif = new CustomerNotification();
        dummyNotif.setBookingId(0L);
        dummyNotif.setPhone(recipient10);
        dummyNotif.setPatientName("Test Patient");
        dummyNotif.setStatus("CONFIRMED");
        dummyNotif.setMessage(customMessage != null && !customMessage.isBlank()
                ? customMessage.trim()
                : "Test alert from " + cfg.getBusinessLabel() + " (Business No: +" + cfg.getBusinessPhone() + ").");

        SendOutcome wa = sendWhatsapp(cfg, dummyBooking, dummyNotif, fullPhone);
        SendOutcome sms = sendSms(cfg, dummyBooking, dummyNotif, recipient10, fullPhone);
        return Map.of(
                "businessPhone", cfg.getBusinessPhone(),
                "to", "+" + fullPhone,
                "whatsapp", Map.of("sent", wa.sent(), "state", wa.state(), "detail", wa.infoOrError()),
                "sms", Map.of("sent", sms.sent(), "state", sms.state(), "detail", sms.infoOrError()));
    }

    private SendOutcome sendWhatsapp(MessagingConfig cfg, Booking b, CustomerNotification n, String fullPhone) {
        String provider = cfg.getWhatsappProvider() != null ? cfg.getWhatsappProvider().trim().toUpperCase() : "NONE";
        if ("NONE".equals(provider) || provider.isBlank()) {
            return new SendOutcome(false, "NOT_CONFIGURED", "Connect Meta WhatsApp Cloud API or Business Webhook in Messages -> Business Auto-Sender Setup");
        }
        try {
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
            return new SendOutcome(false, "NOT_CONFIGURED", "Connect Business Android SIM Gateway or Fast2SMS in Business Auto-Sender Setup");
        }
        try {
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
        HttpRequest.Builder req = HttpRequest.newBuilder()
                .uri(URI.create(url.trim()))
                .timeout(Duration.ofSeconds(12))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body));
        headers.forEach(req::header);
        HttpResponse<String> resp = http.send(req.build(), HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
            return new SendOutcome(true, "AUTO_SENT", "HTTP " + resp.statusCode());
        }
        return new SendOutcome(false, "FAILED", "HTTP " + resp.statusCode() + ": " + truncate(resp.body()));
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

    private void savePair(Booking b, CustomerNotification n) {
        if (n != null) notifications.save(n);
        if (b != null && b.getId() != null) bookings.save(b);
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
