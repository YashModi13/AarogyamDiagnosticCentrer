package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import com.aarogyam.repo.AdminUserRepository;
import com.aarogyam.repo.RolePermissionRepository;
import com.aarogyam.repo.UiThemeRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/auth")
public class AdminAuthController {
    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final int LOCKOUT_MINUTES = 15;

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}
    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank String newPassword) {}

    private final AdminUserRepository users;
    private final RolePermissionRepository rolePermissions;
    private final UiThemeRepository themes;
    private final AdminSessionService sessions;
    private final StaffNotificationService staffNotifications;
    private final AuditLogService audit;
    private final AppProperties props;

    public AdminAuthController(
            AdminUserRepository users,
            RolePermissionRepository rolePermissions,
            UiThemeRepository themes,
            AdminSessionService sessions,
            StaffNotificationService staffNotifications,
            AuditLogService audit,
            AppProperties props) {
        this.users = users;
        this.rolePermissions = rolePermissions;
        this.themes = themes;
        this.sessions = sessions;
        this.staffNotifications = staffNotifications;
        this.audit = audit;
        this.props = props;
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@Valid @RequestBody LoginRequest req, HttpServletRequest httpReq) {
        String cleanUser = cleanText(req.username());
        String rawPass = req.password() != null ? req.password() : "";
        String cleanPass = cleanText(rawPass);

        var userOpt = users.findByUsernameIgnoreCaseAndActiveTrue(cleanUser);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid credentials or account has been deactivated."));
        }

        AdminUser u = userOpt.get();
        LocalDateTime now = LocalDateTime.now();
        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(now)) {
            return ResponseEntity.status(HttpStatus.LOCKED)
                    .body(Map.of("message", "Account temporarily locked due to repeated failed logins. Please try again later."));
        }

        boolean valid = PasswordSecurityUtil.verifyPassword(rawPass, u.getPasswordHash())
                || (!cleanPass.isEmpty() && PasswordSecurityUtil.verifyPassword(cleanPass, u.getPasswordHash()));

        if (!valid) {
            int maxAttempts = props.getSecurity().getMaxFailedLoginAttempts();
            int lockMins = props.getSecurity().getLockoutMinutes();
            int attempts = u.getFailedLoginAttempts() + 1;
            u.setFailedLoginAttempts(attempts);
            if (attempts >= maxAttempts) {
                u.setLockedUntil(now.plusMinutes(lockMins));
                staffNotifications.notifyUser(
                        u.getId(), "SECURITY", "WARNING",
                        "Account temporarily locked",
                        "Your account was locked for " + lockMins + " minutes after " + maxAttempts + " failed sign-in attempts.",
                        "AUTH", u.getId());
            }
            users.save(u);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid credentials or account has been deactivated."));
        }

        // Auto-upgrade legacy unsalted SHA-256 hash to salted PBKDF2 on successful sign-in
        if (PasswordSecurityUtil.isLegacyHash(u.getPasswordHash())) {
            String effectivePass = PasswordSecurityUtil.verifyPassword(rawPass, u.getPasswordHash()) ? rawPass : cleanPass;
            u.setPasswordHash(PasswordSecurityUtil.hashPassword(effectivePass));
        }
        u.setFailedLoginAttempts(0);
        u.setLockedUntil(null);
        u.setLastLoginAt(now);
        users.save(u);

        String token = sessions.createSession(u, httpReq);
        var session = sessions.validate(token, httpReq).orElse(null);
        audit.log(session, "LOGIN", "AUTH", u.getId(), u.getFullName() + " signed in as " + u.getRole());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("userId", u.getId());
        body.put("token", token);
        body.put("tokenType", "Bearer");
        body.put("expiresInSeconds", props.effectiveSessionTtlSeconds());
        if (session != null) {
            body.put("expiresAt", session.expiresAt().toString());
        }
        attachUserProfile(body, u);
        attachPermissions(body, u.getRole());
        return ResponseEntity.ok(body);
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(HttpServletRequest request) {
        String token = AdminSessionService.extractToken(request);
        return sessions.validate(token, request)
                .map(s -> {
                    Map<String, Object> body = new LinkedHashMap<>();
                    body.put("userId", s.userId());
                    body.put("username", s.username());
                    body.put("fullName", s.fullName());
                    body.put("role", s.role());
                    body.put("expiresAt", s.expiresAt().toString());
                    users.findById(s.userId()).ifPresent(u -> attachUserProfile(body, u));
                    attachPermissions(body, s.role());
                    return ResponseEntity.ok(body);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("message", "JWT token missing or expired")));
    }

    private void attachUserProfile(Map<String, Object> body, AdminUser u) {
        body.put("username", u.getUsername());
        body.put("fullName", u.getFullName());
        body.put("role", u.getRole());
        body.put("phone", u.getPhone() != null ? u.getPhone() : "");
        body.put("jobTitle", u.getJobTitle() != null ? u.getJobTitle() : "");
        body.put("bio", u.getBio() != null ? u.getBio() : "");
        String defaultTheme = props.getDefaults().getThemeCode();
        body.put("avatarColor", u.getAvatarColor() != null ? u.getAvatarColor() : props.getDefaults().getAvatarColor());
        String themeCode = u.getPreferredTheme() != null && !u.getPreferredTheme().isBlank()
                ? u.getPreferredTheme()
                : defaultTheme;
        body.put("preferredTheme", themeCode);
        if (u.getLastLoginAt() != null) {
            body.put("lastLoginAt", u.getLastLoginAt().toString());
        }
        themes.findByThemeCodeAndActiveTrue(themeCode)
                .or(() -> themes.findByThemeCodeAndActiveTrue(defaultTheme))
                .ifPresent(t -> body.put("activeTheme", t));
    }

    private void attachPermissions(Map<String, Object> body, String role) {
        String code = role != null ? role.trim().toUpperCase() : "";
        var permOpt = rolePermissions.findById(code);
        body.put("roleTitle", permOpt.map(p -> p.getRoleTitle()).orElse(code));
        body.put("workScope", permOpt.map(p -> p.getWorkScope()).orElse(""));
        body.put("allowedPages", permOpt.map(p -> p.pageList()).orElse(List.of("OVERVIEW")));
        body.put("allowedActions", permOpt.map(p -> p.actionList()).orElse(List.of()));
    }

    @PostMapping("/logout")
    public Map<String, Object> logout(HttpServletRequest request) {
        String token = AdminSessionService.extractToken(request);
        sessions.validate(token, request).ifPresent(s -> audit.log(s, "LOGOUT", "AUTH", s.userId(), s.fullName() + " signed out"));
        sessions.revoke(token);
        return Map.of("loggedOut", true);
    }

    @PostMapping("/change-password")
    public ResponseEntity<Map<String, Object>> changePassword(
            HttpServletRequest request,
            @Valid @RequestBody ChangePasswordRequest req) {
        String token = AdminSessionService.extractToken(request);
        var sessionOpt = sessions.validate(token, request);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Unauthorized"));
        }
        AdminUser user = users.findById(sessionOpt.get().userId()).orElseThrow();
        if (!PasswordSecurityUtil.verifyPassword(req.currentPassword(), user.getPasswordHash())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Current password is incorrect."));
        }
        String cleanNew = cleanText(req.newPassword());
        String strengthErr = PasswordSecurityUtil.validateStrength(cleanNew);
        if (strengthErr != null) {
            return ResponseEntity.badRequest().body(Map.of("message", strengthErr));
        }
        if (PasswordSecurityUtil.verifyPassword(cleanNew, user.getPasswordHash())) {
            return ResponseEntity.badRequest().body(Map.of("message", "New password must be different from your current password."));
        }
        user.setPasswordHash(PasswordSecurityUtil.hashPassword(cleanNew));
        user.setUpdatedAt(LocalDateTime.now());
        users.save(user);
        sessions.revokeByUserId(user.getId(), "PASSWORD_CHANGED");
        AdminUser refreshed = users.findById(user.getId()).orElse(user);

        String newToken = sessions.createSession(refreshed, request);
        var newSession = sessions.validate(newToken, request).orElse(null);
        staffNotifications.notifyUser(
                user.getId(), "SECURITY", "SUCCESS",
                "Password changed successfully",
                "Your password was updated and all other active sessions have been signed out.",
                "PROFILE", user.getId());
        audit.log(sessionOpt.get(), "CHANGE_PASSWORD", "STAFF_USER", user.getId(), "Password updated (other sessions invalidated)");

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("updated", true);
        body.put("token", newToken);
        if (newSession != null) body.put("expiresAt", newSession.expiresAt().toString());
        return ResponseEntity.ok(body);
    }

    static String cleanText(String s) {
        if (s == null) return "";
        return s.replaceAll("[\\u00A0\\u200B-\\u200D\\uFEFF]", " ").strip();
    }
}
