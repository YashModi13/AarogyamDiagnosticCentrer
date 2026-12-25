package com.aarogyam.web;

import com.aarogyam.model.MessageTemplate;
import com.aarogyam.repo.MessageTemplateRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/message-templates")
public class MessageTemplateController {
    public record UpdateTemplateBody(
            String name,
            String description,
            String subject,
            @NotBlank String bodyTemplate,
            Boolean active) {}

    private final MessageTemplateRepository repo;
    private final MessageTemplateService templateService;
    private final AuditLogService audit;
    private final AppProperties props;

    public MessageTemplateController(
            MessageTemplateRepository repo,
            MessageTemplateService templateService,
            AuditLogService audit,
            AppProperties props) {
        this.repo = repo;
        this.templateService = templateService;
        this.audit = audit;
        this.props = props;
    }

    @GetMapping
    public List<MessageTemplate> list() {
        return repo.findAllByOrderByChannelAscNameAsc();
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateTemplateBody body,
            HttpServletRequest req) {
        var opt = repo.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        MessageTemplate tpl = opt.get();
        if (body.name() != null && !body.name().isBlank()) tpl.setName(body.name().trim());
        if (body.description() != null) tpl.setDescription(body.description().trim());
        if ("EMAIL".equalsIgnoreCase(tpl.getChannel()) && body.subject() != null) {
            tpl.setSubject(body.subject().trim());
        }
        tpl.setBodyTemplate(body.bodyTemplate().trim());
        if (body.active() != null) tpl.setActive(body.active());

        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        tpl.setUpdatedBy(actor != null ? actor.fullName() + " (" + actor.role().toUpperCase() + ")" : "SUPER_ADMIN");
        tpl.setUpdatedAt(LocalDateTime.now());
        MessageTemplate saved = repo.save(tpl);

        audit.log(req, "UPDATE_MESSAGE_TEMPLATE", "MESSAGE_TEMPLATE", saved.getId(),
                "Updated template " + saved.getTemplateCode() + " (" + saved.getChannel() + ")");
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/{id}/preview")
    public ResponseEntity<?> preview(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> draft) {
        var opt = repo.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        MessageTemplate tpl = opt.get();
        boolean isEmail = "EMAIL".equalsIgnoreCase(tpl.getChannel());

        String brand = props.getMail().getFromName() != null && !props.getMail().getFromName().isBlank()
                ? props.getMail().getFromName().trim() : "Aarogyam Diagnostic Centre";
        Map<String, String> sample = new LinkedHashMap<>();
        sample.put("brand", brand);
        sample.put("fullName", "Yash Modi");
        sample.put("patientName", "Arpit Modi");
        sample.put("otp", "811876");
        sample.put("expireMinutes", String.valueOf(Math.max(1, props.getTwoFactor().getOtpExpireMinutes())));
        sample.put("bookingId", "1042");
        sample.put("status", "CONFIRMED");
        sample.put("category", "SECURITY");
        sample.put("title", "Booking #1042 — Confirmed");
        sample.put("message", "Your home sample collection is confirmed for tomorrow 06:00 AM - 08:00 AM.");
        sample.put("year", String.valueOf(Year.now().getValue()));

        String subjTpl = draft != null && draft.containsKey("subject") ? draft.get("subject") : tpl.getSubject();
        String bodyTpl = draft != null && draft.containsKey("bodyTemplate") ? draft.get("bodyTemplate") : tpl.getBodyTemplate();

        return ResponseEntity.ok(Map.of(
                "channel", tpl.getChannel(),
                "subject", templateService.applyVars(subjTpl != null ? subjTpl : "", sample, false),
                "body", templateService.applyVars(bodyTpl != null ? bodyTpl : "", sample, isEmail)));
    }
}
