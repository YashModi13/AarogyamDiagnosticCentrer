package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import com.aarogyam.model.StaffNotification;
import com.aarogyam.repo.AdminUserRepository;
import com.aarogyam.repo.StaffNotificationRepository;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * Per-user staff notification dispatcher (strictly recipient-scoped for IDOR safety).
 */
@Service
public class StaffNotificationService {
    private final StaffNotificationRepository repo;
    private final AdminUserRepository users;
    private final StaffNotificationWebSocketHandler wsHandler;
    private final EmailNotificationService emailService;

    public StaffNotificationService(
            StaffNotificationRepository repo,
            AdminUserRepository users,
            StaffNotificationWebSocketHandler wsHandler,
            EmailNotificationService emailService) {
        this.repo = repo;
        this.users = users;
        this.wsHandler = wsHandler;
        this.emailService = emailService;
    }

    public void notifyUser(Long userId, String category, String severity, String title, String message, String entityType, Object entityId) {
        if (userId == null) return;
        try {
            StaffNotification n = new StaffNotification();
            n.setRecipientUserId(userId);
            n.setCategory(category != null ? category : "SYSTEM");
            n.setSeverity(severity != null ? severity : "INFO");
            n.setTitle(trim(title, 155));
            n.setMessage(trim(message, 590));
            n.setEntityType(entityType);
            n.setEntityId(entityId != null ? String.valueOf(entityId) : null);
            StaffNotification saved = repo.save(n);
            long unread = repo.countByRecipientUserIdAndReadFalse(userId);
            wsHandler.pushNotification(userId, saved, unread);
            users.findById(userId).ifPresent(u ->
                    emailService.sendStaffAlertEmail(u, saved.getCategory(), saved.getTitle(), saved.getMessage()));
        } catch (Exception ignored) {}
    }

    public void notifyRoles(Set<String> roles, String category, String severity, String title, String message, String entityType, Object entityId) {
        if (roles == null || roles.isEmpty()) return;
        try {
            List<AdminUser> active = users.findByActiveTrueOrderByRoleAscFullNameAsc();
            for (AdminUser u : active) {
                if (u.getRole() != null && roles.contains(u.getRole().toUpperCase())) {
                    notifyUser(u.getId(), category, severity, title, message, entityType, entityId);
                }
            }
        } catch (Exception ignored) {}
    }

    private static String trim(String s, int max) {
        if (s == null) return "";
        return s.length() > max ? s.substring(0, max) : s;
    }
}
