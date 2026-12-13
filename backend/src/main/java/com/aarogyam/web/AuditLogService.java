package com.aarogyam.web;

import com.aarogyam.model.ActivityLog;
import com.aarogyam.repo.ActivityLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;

@Service
public class AuditLogService {
    private final ActivityLogRepository logs;

    public AuditLogService(ActivityLogRepository logs) {
        this.logs = logs;
    }

    public void log(AdminSessionService.AdminSession actor, String action, String entityType, Object entityId, String details) {
        if (actor == null) return;
        ActivityLog row = new ActivityLog();
        row.setActorUserId(actor.userId());
        row.setActorUsername(actor.username());
        row.setActorName(actor.fullName());
        row.setActorRole(actor.role());
        row.setAction(action);
        row.setEntityType(entityType);
        row.setEntityId(entityId != null ? String.valueOf(entityId) : null);
        row.setDetails(details != null && details.length() > 790 ? details.substring(0, 790) : details);
        logs.save(row);
    }

    public void log(HttpServletRequest req, String action, String entityType, Object entityId, String details) {
        Object attr = req.getAttribute("adminSession");
        if (attr instanceof AdminSessionService.AdminSession s) {
            log(s, action, entityType, entityId, details);
        }
    }
}
