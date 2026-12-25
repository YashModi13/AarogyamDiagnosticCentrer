package com.aarogyam.web;

import com.aarogyam.model.CustomerNotification;
import com.aarogyam.repo.CustomerNotificationRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class NotificationController {
    public record ChannelBody(String channel, Boolean sent) {}

    private final CustomerNotificationRepository notifications;
    private final NotificationService notificationService;
    private final AuditLogService audit;
    private final AppProperties props;

    public NotificationController(
            CustomerNotificationRepository notifications,
            NotificationService notificationService,
            AuditLogService audit,
            AppProperties props) {
        this.notifications = notifications;
        this.notificationService = notificationService;
        this.audit = audit;
        this.props = props;
    }

    @GetMapping("/notifications")
    public Map<String, Object> listForPhone(@RequestParam String phone) {
        String clean = phone == null ? "" : phone.trim();
        if (!clean.matches("^[6-9]\\d{9}$")) {
            return Map.of("unreadCount", 0, "notifications", List.of());
        }
        List<CustomerNotification> list = notifications.findTop30ByPhoneOrderByCreatedAtDescIdDesc(clean);
        long unread = notifications.countByPhoneAndReadFalse(clean);
        return Map.of("unreadCount", unread, "notifications", list);
    }

    @PatchMapping("/notifications/{id}/read")
    public ResponseEntity<?> markRead(@PathVariable Long id, @RequestParam String phone) {
        String clean = phone == null ? "" : phone.trim();
        if (!clean.matches("^[6-9]\\d{9}$")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Valid mobile number is required."));
        }
        // IDOR protection: verify notification belongs to the requesting customer phone
        return notifications.findById(id)
                .filter(n -> clean.equals(n.getPhone()))
                .map(n -> {
                    n.setRead(true);
                    return ResponseEntity.ok(notifications.save(n));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/notifications/read-all")
    public ResponseEntity<Map<String, Object>> markAllRead(@RequestParam String phone) {
        String clean = phone == null ? "" : phone.trim();
        if (!clean.matches("^[6-9]\\d{9}$")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Valid mobile number is required."));
        }
        List<CustomerNotification> list = notifications.findTop30ByPhoneOrderByCreatedAtDescIdDesc(clean);
        for (CustomerNotification n : list) {
            if (!n.isRead()) {
                n.setRead(true);
                notifications.save(n);
            }
        }
        return ResponseEntity.ok(Map.of("updated", true));
    }

    @GetMapping("/admin/notifications")
    public Object adminList(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset,
            @RequestParam(required = false) String channel,
            @RequestParam(required = false) String q) {
        if (limit == null && offset == null) {
            return notifications.findTop100ByOrderByCreatedAtDescIdDesc();
        }
        Specification<CustomerNotification> spec = (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            String ch = channel != null ? channel.trim().toUpperCase() : "ALL";
            switch (ch) {
                case "WA_NOT_SENT" -> preds.add(cb.isFalse(root.get("whatsappSent")));
                case "WA_SENT" -> preds.add(cb.isTrue(root.get("whatsappSent")));
                case "SMS_NOT_SENT" -> preds.add(cb.isFalse(root.get("smsSent")));
                case "SMS_SENT" -> preds.add(cb.isTrue(root.get("smsSent")));
                case "UNREAD" -> preds.add(cb.isFalse(root.get("read")));
                case "READ" -> preds.add(cb.isTrue(root.get("read")));
                default -> {}
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase() + "%";
                List<Predicate> ors = new ArrayList<>(List.of(
                        cb.like(cb.lower(cb.coalesce(root.get("patientName"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("phone"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("message"), "")), like)
                ));
                try {
                    long bid = Long.parseLong(q.trim());
                    ors.add(cb.equal(root.get("bookingId"), bid));
                } catch (NumberFormatException ignored) {}
                preds.add(cb.or(ors.toArray(new Predicate[0])));
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };
        var pageReq = OffsetLimitPageable.of(limit, offset, props, Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Page<CustomerNotification> page = notifications.findAll(spec, pageReq);
        Map<String, Object> summary = Map.of(
                "totalAll", notifications.count(),
                "waSent", notifications.countByWhatsappSentTrue(),
                "smsSent", notifications.countBySmsSentTrue(),
                "readCount", notifications.countByReadTrue()
        );
        return PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset(), summary);
    }

    @PostMapping("/admin/notifications/{id}/channel-sent")
    public ResponseEntity<CustomerNotification> markNotificationChannel(
            @PathVariable Long id,
            @RequestBody ChannelBody body,
            HttpServletRequest req) {
        return notifications.findById(id).map(n -> {
            var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
            String actorLabel = actor != null ? actor.fullName() + " (" + actor.role().toUpperCase() + ")" : "Staff";
            String channel = body.channel() != null ? body.channel().trim().toUpperCase() : "WHATSAPP";
            boolean sent = body.sent() == null || body.sent();

            CustomerNotification saved = notificationService.recordNotificationChannelDispatch(n, channel, sent, actorLabel);
            audit.log(req, "CUSTOMER_MESSAGE_" + channel, "BOOKING", n.getBookingId(),
                    channel + " marked " + (sent ? "SENT" : "NOT_SENT")
                            + " on Alert #" + n.getId() + " (" + n.getPhone() + ", status " + n.getStatus() + ")");
            return ResponseEntity.ok(saved);
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/admin/notifications/{id}/auto-retry")
    public ResponseEntity<CustomerNotification> retryNotificationAutoSend(
            @PathVariable Long id,
            HttpServletRequest req) {
        return notifications.findById(id).map(n -> {
            CustomerNotification saved = notificationService.retryNotificationAutoDispatch(n);
            audit.log(req, "AUTO_RETRY_MESSAGE", "BOOKING", saved.getBookingId(),
                    "Auto-send triggered from Business Number on Alert #" + saved.getId()
                            + " -> WA: " + saved.getWhatsappDeliveryState()
                            + ", SMS: " + saved.getSmsDeliveryState());
            return ResponseEntity.ok(saved);
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }
}
