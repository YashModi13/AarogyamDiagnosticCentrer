package com.aarogyam.web;

import com.aarogyam.model.ActivityLog;
import com.aarogyam.model.AdminUser;
import com.aarogyam.model.StaffNotification;
import com.aarogyam.model.UiTheme;
import com.aarogyam.repo.ActivityLogRepository;
import com.aarogyam.repo.AdminUserRepository;
import com.aarogyam.repo.RolePermissionRepository;
import com.aarogyam.repo.StaffNotificationRepository;
import com.aarogyam.repo.UiThemeRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Self-service Profile, User-wise Theme, and Staff Notification endpoints.
 * Strictly IDOR-safe: ALWAYS derives userId from the verified JWT session, never from request parameters.
 */
@RestController
@RequestMapping("/api/admin")
public class StaffProfileController {
    private static final Pattern HEX_COLOR = Pattern.compile("^#[0-9a-fA-F]{6}$");

    public record UpdateProfileBody(
            @NotBlank @Size(max = 120) String fullName,
            @Size(max = 20) String phone,
            @Size(max = 100) String jobTitle,
            @Size(max = 400) String bio,
            @Size(max = 20) String avatarColor,
            @Size(max = 40) String preferredTheme) {}

    public record UpdateThemeBody(@NotBlank String themeCode) {}

    private final AdminUserRepository users;
    private final UiThemeRepository themes;
    private final RolePermissionRepository rolePermissions;
    private final StaffNotificationRepository notifications;
    private final StaffNotificationService staffNotifications;
    private final StaffNotificationWebSocketHandler wsHandler;
    private final ActivityLogRepository activityLogs;
    private final AuditLogService audit;
    private final AppProperties props;

    public StaffProfileController(
            AdminUserRepository users,
            UiThemeRepository themes,
            RolePermissionRepository rolePermissions,
            StaffNotificationRepository notifications,
            StaffNotificationService staffNotifications,
            StaffNotificationWebSocketHandler wsHandler,
            ActivityLogRepository activityLogs,
            AuditLogService audit,
            AppProperties props) {
        this.users = users;
        this.themes = themes;
        this.rolePermissions = rolePermissions;
        this.notifications = notifications;
        this.staffNotifications = staffNotifications;
        this.wsHandler = wsHandler;
        this.activityLogs = activityLogs;
        this.audit = audit;
        this.props = props;
    }

    private AdminSessionService.AdminSession session(HttpServletRequest req) {
        return (AdminSessionService.AdminSession) req.getAttribute("adminSession");
    }

    @GetMapping("/themes")
    public List<UiTheme> listThemes() {
        return themes.findByActiveTrueOrderByDisplayOrderAscThemeCodeAsc();
    }

    @GetMapping("/profile")
    public ResponseEntity<Map<String, Object>> myProfile(HttpServletRequest req) {
        var s = session(req);
        if (s == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        return users.findById(s.userId())
                .map(u -> ResponseEntity.ok(toProfileResponse(u)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@Valid @RequestBody UpdateProfileBody body, HttpServletRequest req) {
        var s = session(req);
        if (s == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        var opt = users.findById(s.userId());
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        AdminUser u = opt.get();
        String fullName = AdminAuthController.cleanText(body.fullName());
        if (fullName.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Full name cannot be empty."));
        }
        u.setFullName(fullName);

        if (body.phone() != null) {
            String phone = AdminAuthController.cleanText(body.phone());
            if (!phone.isEmpty() && !phone.matches("^[0-9+\\-\\s]{7,20}$")) {
                return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid phone number."));
            }
            u.setPhone(phone.isEmpty() ? null : phone);
        }
        if (body.jobTitle() != null) {
            String jt = AdminAuthController.cleanText(body.jobTitle());
            u.setJobTitle(jt.isEmpty() ? null : jt);
        }
        if (body.bio() != null) {
            String bio = AdminAuthController.cleanText(body.bio());
            u.setBio(bio.isEmpty() ? null : bio);
        }
        if (body.avatarColor() != null && HEX_COLOR.matcher(body.avatarColor().trim()).matches()) {
            u.setAvatarColor(body.avatarColor().trim().toUpperCase());
        }
        if (body.preferredTheme() != null && !body.preferredTheme().isBlank()) {
            String code = body.preferredTheme().trim().toLowerCase();
            if (themes.findByThemeCodeAndActiveTrue(code).isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Selected theme is not available."));
            }
            u.setPreferredTheme(code);
        }

        u.setUpdatedAt(LocalDateTime.now());
        AdminUser saved = users.save(u);
        audit.log(req, "UPDATE_PROFILE", "PROFILE", saved.getId(), "Updated personal profile details");
        staffNotifications.notifyUser(
                saved.getId(), "PROFILE", "SUCCESS",
                "Profile updated",
                "Your personal profile details were saved.",
                "PROFILE", saved.getId());
        return ResponseEntity.ok(toProfileResponse(saved));
    }

    @PutMapping("/profile/theme")
    public ResponseEntity<?> updateTheme(@Valid @RequestBody UpdateThemeBody body, HttpServletRequest req) {
        var s = session(req);
        if (s == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        String code = body.themeCode().trim().toLowerCase();
        var themeOpt = themes.findByThemeCodeAndActiveTrue(code);
        if (themeOpt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Selected theme does not exist or is inactive."));
        }
        var userOpt = users.findById(s.userId());
        if (userOpt.isEmpty()) return ResponseEntity.notFound().build();

        AdminUser u = userOpt.get();
        u.setPreferredTheme(code);
        u.setUpdatedAt(LocalDateTime.now());
        users.save(u);

        audit.log(req, "UPDATE_THEME", "PROFILE", u.getId(), "Switched UI theme to " + themeOpt.get().getThemeName());
        return ResponseEntity.ok(Map.of(
                "preferredTheme", code,
                "activeTheme", themeOpt.get()));
    }

    @GetMapping("/profile/activity")
    public ResponseEntity<PagedResult<ActivityLog>> myActivity(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset,
            HttpServletRequest req) {
        var s = session(req);
        if (s == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        var pageReq = OffsetLimitPageable.of(
                limit, offset, props,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Page<ActivityLog> page = activityLogs.findByActorUserId(s.userId(), pageReq);
        return ResponseEntity.ok(PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset()));
    }

    // ---- Staff Notifications (strictly scoped to current JWT userId -> zero IDOR) ----
    @GetMapping("/staff-notifications")
    public ResponseEntity<Map<String, Object>> myNotifications(
            @RequestParam(defaultValue = "false") boolean unreadOnly,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset,
            HttpServletRequest req) {
        var s = session(req);
        if (s == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        long unreadCount = notifications.countByRecipientUserIdAndReadFalse(s.userId());

        if (limit == null && offset == null) {
            List<StaffNotification> items = notifications.findTop30ByRecipientUserIdOrderByCreatedAtDescIdDesc(s.userId());
            if (unreadOnly) items = items.stream().filter(n -> !n.isRead()).toList();
            return ResponseEntity.ok(Map.of("unreadCount", unreadCount, "items", items));
        }

        var pageReq = OffsetLimitPageable.of(
                limit, offset, props,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Page<StaffNotification> page = unreadOnly
                ? notifications.findByRecipientUserIdAndReadFalse(s.userId(), pageReq)
                : notifications.findByRecipientUserId(s.userId(), pageReq);
        return ResponseEntity.ok(Map.of(
                "unreadCount", unreadCount,
                "items", page.getContent(),
                "total", page.getTotalElements(),
                "limit", pageReq.getPageSize(),
                "offset", pageReq.getOffset(),
                "hasMore", pageReq.getOffset() + page.getNumberOfElements() < page.getTotalElements()));
    }

    @PatchMapping("/staff-notifications/{id}/read")
    public ResponseEntity<?> markRead(@PathVariable Long id, HttpServletRequest req) {
        var s = session(req);
        if (s == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        // IDOR-safe: strictly scoped to authenticated user's recipientUserId
        return notifications.findByIdAndRecipientUserId(id, s.userId())
                .map(n -> {
                    n.setRead(true);
                    StaffNotification saved = notifications.save(n);
                    wsHandler.pushUnreadCount(s.userId(), notifications.countByRecipientUserIdAndReadFalse(s.userId()));
                    return ResponseEntity.ok(saved);
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/staff-notifications/read-all")
    public ResponseEntity<Map<String, Object>> markAllRead(HttpServletRequest req) {
        var s = session(req);
        if (s == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        int updated = notifications.markAllReadForUser(s.userId());
        wsHandler.pushUnreadCount(s.userId(), 0L);
        return ResponseEntity.ok(Map.of("updated", updated));
    }

    @DeleteMapping("/staff-notifications/{id}")
    public ResponseEntity<?> deleteMyNotification(@PathVariable Long id, HttpServletRequest req) {
        var s = session(req);
        if (s == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        int deleted = notifications.deleteByIdAndRecipientUserId(id, s.userId());
        if (deleted == 0) return ResponseEntity.notFound().build();
        wsHandler.pushUnreadCount(s.userId(), notifications.countByRecipientUserIdAndReadFalse(s.userId()));
        return ResponseEntity.ok(Map.of("deleted", true));
    }

    private Map<String, Object> toProfileResponse(AdminUser u) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("userId", u.getId());
        map.put("username", u.getUsername());
        map.put("fullName", u.getFullName());
        map.put("phone", u.getPhone() != null ? u.getPhone() : "");
        map.put("role", u.getRole());
        map.put("jobTitle", u.getJobTitle() != null ? u.getJobTitle() : "");
        map.put("bio", u.getBio() != null ? u.getBio() : "");
        String defaultTheme = props.getDefaults().getThemeCode();
        map.put("avatarColor", u.getAvatarColor() != null ? u.getAvatarColor() : props.getDefaults().getAvatarColor());
        String themeCode = u.getPreferredTheme() != null && !u.getPreferredTheme().isBlank()
                ? u.getPreferredTheme() : defaultTheme;
        map.put("preferredTheme", themeCode);
        map.put("active", u.isActive());
        map.put("createdAt", u.getCreatedAt() != null ? u.getCreatedAt().toString() : null);
        map.put("updatedAt", u.getUpdatedAt() != null ? u.getUpdatedAt().toString() : null);
        map.put("lastLoginAt", u.getLastLoginAt() != null ? u.getLastLoginAt().toString() : null);
        map.put("twoFactorEnabled", u.isTwoFactorEnabled());
        map.put("globalTwoFactorEnabled", props.getTwoFactor().isEnabled());

        themes.findByThemeCodeAndActiveTrue(themeCode)
                .or(() -> themes.findByThemeCodeAndActiveTrue(defaultTheme))
                .ifPresent(t -> map.put("activeTheme", t));

        var permOpt = rolePermissions.findById(u.getRole().toUpperCase());
        map.put("roleTitle", permOpt.map(p -> p.getRoleTitle()).orElse(u.getRole()));
        map.put("workScope", permOpt.map(p -> p.getWorkScope()).orElse(""));
        map.put("allowedPages", permOpt.map(p -> p.pageList()).orElse(List.of("OVERVIEW")));
        map.put("allowedActions", permOpt.map(p -> p.actionList()).orElse(List.of()));
        return map;
    }
}
