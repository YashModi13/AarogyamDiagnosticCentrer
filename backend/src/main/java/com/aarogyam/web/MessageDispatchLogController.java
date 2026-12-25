package com.aarogyam.web;

import com.aarogyam.model.MessageDispatchLog;
import com.aarogyam.repo.MessageDispatchLogRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/message-logs")
public class MessageDispatchLogController {
    private static final Set<String> ADMIN_ROLES = Set.of("SUPER_ADMIN", "ADMIN");

    private final MessageDispatchLogRepository repo;
    private final AppProperties props;

    public MessageDispatchLogController(MessageDispatchLogRepository repo, AppProperties props) {
        this.repo = repo;
        this.props = props;
    }

    @GetMapping
    public PagedResult<MessageDispatchLog> list(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset,
            @RequestParam(required = false) String channel,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String fromDate,
            @RequestParam(required = false) String toDate,
            @RequestParam(required = false) String q,
            HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null && actor.role() != null ? actor.role().toUpperCase() : "";
        boolean isPrivileged = ADMIN_ROLES.contains(role);

        Specification<MessageDispatchLog> spec = (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();

            // Restrict LOGIN_OTP dispatch rows to SUPER_ADMIN & ADMIN roles only
            if (!isPrivileged) {
                preds.add(cb.notEqual(cb.upper(root.get("category")), "LOGIN_OTP"));
            }

            String ch = channel != null ? channel.trim().toUpperCase() : "ALL";
            if (!ch.isEmpty() && !"ALL".equals(ch)) {
                preds.add(cb.equal(cb.upper(root.get("channel")), ch));
            }
            String st = status != null ? status.trim().toUpperCase() : "ALL";
            if (!st.isEmpty() && !"ALL".equals(st)) {
                preds.add(cb.equal(cb.upper(root.get("status")), st));
            }
            String cat = category != null ? category.trim().toUpperCase() : "ALL";
            if (!cat.isEmpty() && !"ALL".equals(cat)) {
                preds.add(cb.equal(cb.upper(root.get("category")), cat));
            }
            if (fromDate != null && !fromDate.isBlank()) {
                try {
                    LocalDateTime start = LocalDate.parse(fromDate.trim()).atStartOfDay();
                    preds.add(cb.greaterThanOrEqualTo(root.get("createdAt"), start));
                } catch (Exception ignored) {}
            }
            if (toDate != null && !toDate.isBlank()) {
                try {
                    LocalDateTime end = LocalDate.parse(toDate.trim()).plusDays(1).atStartOfDay();
                    preds.add(cb.lessThan(root.get("createdAt"), end));
                } catch (Exception ignored) {}
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase() + "%";
                preds.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.get("recipient"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("recipientName"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("subject"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("messageBody"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("provider"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("entityId"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("triggeredBy"), "")), like),
                        cb.like(cb.lower(cb.coalesce(root.get("errorDetail"), "")), like)
                ));
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };

        var pageReq = OffsetLimitPageable.of(
                limit, offset, props,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Page<MessageDispatchLog> page = repo.findAll(spec, pageReq);

        Map<String, Object> summary = buildSummary(isPrivileged);
        return PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset(), summary);
    }

    @GetMapping("/quota")
    public Map<String, Object> quota(HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String role = actor != null && actor.role() != null ? actor.role().toUpperCase() : "";
        return buildSummary(ADMIN_ROLES.contains(role));
    }

    private Map<String, Object> buildSummary(boolean isPrivileged) {
        LocalDateTime todayStart = LocalDate.now().atStartOfDay();
        int dailyLimit = Math.max(0, props.getMail().getDailyLimit());
        int warnPercent = Math.max(1, Math.min(100, props.getMail().getDailyWarnPercent()));
        long emailSentToday = repo.countByChannelIgnoreCaseAndStatusIgnoreCaseAndCreatedAtGreaterThanEqual(
                "EMAIL", "SENT", todayStart);
        long emailFailedToday = repo.countByChannelIgnoreCaseAndStatusIgnoreCaseAndCreatedAtGreaterThanEqual(
                "EMAIL", "FAILED", todayStart);
        long smsSentToday = repo.countByChannelIgnoreCaseAndStatusIgnoreCaseAndCreatedAtGreaterThanEqual(
                "SMS", "SENT", todayStart);
        long whatsappSentToday = repo.countByChannelIgnoreCaseAndStatusIgnoreCaseAndCreatedAtGreaterThanEqual(
                "WHATSAPP", "SENT", todayStart);
        long remaining = dailyLimit > 0 ? Math.max(0L, dailyLimit - emailSentToday) : -1L;
        int usagePercent = dailyLimit > 0 ? (int) Math.min(100L, Math.round(emailSentToday * 100.0 / dailyLimit)) : 0;
        String quotaStatus = (dailyLimit > 0 && emailSentToday >= dailyLimit)
                ? "LIMIT_REACHED"
                : (dailyLimit > 0 && usagePercent >= warnPercent ? "NEAR_LIMIT" : "OK");

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalAll", isPrivileged ? repo.count() : repo.countByCategoryNotIgnoreCase("LOGIN_OTP"));
        summary.put("sentCount", repo.countByStatusIgnoreCase("SENT"));
        summary.put("failedCount", repo.countByStatusIgnoreCase("FAILED"));
        summary.put("emailSent", repo.countByChannelIgnoreCaseAndStatusIgnoreCase("EMAIL", "SENT"));
        summary.put("smsSent", repo.countByChannelIgnoreCaseAndStatusIgnoreCase("SMS", "SENT"));
        summary.put("whatsappSent", repo.countByChannelIgnoreCaseAndStatusIgnoreCase("WHATSAPP", "SENT"));
        summary.put("dailyEmailLimit", dailyLimit);
        summary.put("dailyEmailWarnPercent", warnPercent);
        summary.put("emailSentToday", emailSentToday);
        summary.put("emailFailedToday", emailFailedToday);
        summary.put("emailRemainingToday", remaining);
        summary.put("emailUsagePercent", usagePercent);
        summary.put("emailQuotaStatus", quotaStatus);
        summary.put("smsSentToday", smsSentToday);
        summary.put("whatsappSentToday", whatsappSentToday);
        return summary;
    }
}
