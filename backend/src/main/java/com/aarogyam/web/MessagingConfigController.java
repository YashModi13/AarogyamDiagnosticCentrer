package com.aarogyam.web;

import com.aarogyam.model.MessagingConfig;
import com.aarogyam.repo.MessagingConfigRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/messaging-config")
public class MessagingConfigController {
    private static final Set<String> ADMIN_ROLES = Set.of("SUPER_ADMIN", "ADMIN");

    public record TestSendBody(String phone, String email, String message) {}

    private final MessagingConfigRepository configRepo;
    private final BusinessAutoSenderService autoSender;
    private final AuditLogService audit;

    public MessagingConfigController(
            MessagingConfigRepository configRepo,
            BusinessAutoSenderService autoSender,
            AuditLogService audit) {
        this.configRepo = configRepo;
        this.autoSender = autoSender;
        this.audit = audit;
    }

    @GetMapping
    public ResponseEntity<?> get(HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null ? actor.role().toUpperCase() : "";
        if (!ADMIN_ROLES.contains(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Admin access required."));
        }
        MessagingConfig cfg = autoSender.currentConfig();
        return ResponseEntity.ok(toSafeDto(cfg));
    }

    @PutMapping
    public ResponseEntity<?> update(@RequestBody Map<String, Object> body, HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null ? actor.role().toUpperCase() : "";
        if (!ADMIN_ROLES.contains(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Admin access required."));
        }

        MessagingConfig cfg = configRepo.findById(1L).orElseGet(() -> {
            MessagingConfig c = new MessagingConfig();
            c.setId(1L);
            return c;
        });

        if (body.containsKey("businessPhone")) cfg.setBusinessPhone(str(body.get("businessPhone")).replaceAll("\\D", ""));
        if (body.containsKey("businessLabel")) cfg.setBusinessLabel(str(body.get("businessLabel")));
        if (body.containsKey("autoSendEnabled")) cfg.setAutoSendEnabled(Boolean.parseBoolean(String.valueOf(body.get("autoSendEnabled"))));
        if (body.containsKey("whatsappProvider")) cfg.setWhatsappProvider(str(body.get("whatsappProvider")).toUpperCase());
        if (body.containsKey("whatsappPhoneNumberId")) cfg.setWhatsappPhoneNumberId(str(body.get("whatsappPhoneNumberId")));
        if (body.containsKey("whatsappTemplateName")) cfg.setWhatsappTemplateName(str(body.get("whatsappTemplateName")));
        if (body.containsKey("whatsappTemplateLang")) cfg.setWhatsappTemplateLang(str(body.get("whatsappTemplateLang")));
        if (body.containsKey("whatsappWebhookUrl")) cfg.setWhatsappWebhookUrl(str(body.get("whatsappWebhookUrl")));
        if (body.containsKey("smsProvider")) cfg.setSmsProvider(str(body.get("smsProvider")).toUpperCase());
        if (body.containsKey("smsGatewayUrl")) cfg.setSmsGatewayUrl(str(body.get("smsGatewayUrl")));
        if (body.containsKey("smsSenderId")) cfg.setSmsSenderId(str(body.get("smsSenderId")));

        String newWaTok = str(body.get("whatsappApiToken"));
        if (!newWaTok.isBlank() && !newWaTok.startsWith("••••")) cfg.setWhatsappApiToken(newWaTok);
        if (Boolean.TRUE.equals(body.get("clearWhatsappToken"))) cfg.setWhatsappApiToken(null);

        String newSmsTok = str(body.get("smsGatewayToken"));
        if (!newSmsTok.isBlank() && !newSmsTok.startsWith("••••")) cfg.setSmsGatewayToken(newSmsTok);
        if (Boolean.TRUE.equals(body.get("clearSmsToken"))) cfg.setSmsGatewayToken(null);

        cfg.setUpdatedBy(actor.fullName() + " (" + role + ")");
        cfg.setUpdatedAt(LocalDateTime.now());
        MessagingConfig saved = configRepo.save(cfg);

        audit.log(req, "UPDATE_MESSAGING_CONFIG", "MESSAGING_CONFIG", 1L,
                "BusinessPhone: " + saved.getBusinessPhone()
                        + ", WA: " + saved.getWhatsappProvider()
                        + ", SMS: " + saved.getSmsProvider()
                        + ", AutoSend: " + saved.isAutoSendEnabled());

        return ResponseEntity.ok(toSafeDto(saved));
    }

    @PostMapping("/test")
    public ResponseEntity<?> test(@RequestBody TestSendBody body, HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null ? actor.role().toUpperCase() : "";
        if (!ADMIN_ROLES.contains(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Admin access required."));
        }
        String actorLabel = actor.fullName() + " (" + role + ")";
        return ResponseEntity.ok(autoSender.sendTest(body.phone(), body.email(), body.message(), actorLabel));
    }

    private Map<String, Object> toSafeDto(MessagingConfig c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("businessPhone", c.getBusinessPhone());
        m.put("businessLabel", c.getBusinessLabel());
        m.put("autoSendEnabled", c.isAutoSendEnabled());
        m.put("whatsappProvider", c.getWhatsappProvider());
        m.put("whatsappPhoneNumberId", c.getWhatsappPhoneNumberId());
        m.put("hasWhatsappToken", c.getWhatsappApiToken() != null && !c.getWhatsappApiToken().isBlank());
        m.put("whatsappTemplateName", c.getWhatsappTemplateName());
        m.put("whatsappTemplateLang", c.getWhatsappTemplateLang());
        m.put("whatsappWebhookUrl", c.getWhatsappWebhookUrl());
        m.put("smsProvider", c.getSmsProvider());
        m.put("smsGatewayUrl", c.getSmsGatewayUrl());
        m.put("hasSmsToken", c.getSmsGatewayToken() != null && !c.getSmsGatewayToken().isBlank());
        m.put("smsSenderId", c.getSmsSenderId());
        m.put("updatedBy", c.getUpdatedBy());
        m.put("updatedAt", c.getUpdatedAt());
        return m;
    }

    private static String str(Object o) { return o != null ? String.valueOf(o).trim() : ""; }
}
