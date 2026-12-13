package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import com.aarogyam.repo.AdminUserRepository;
import com.aarogyam.repo.RolePermissionRepository;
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
    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}
    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank String newPassword) {}

    private final AdminUserRepository users;
    private final RolePermissionRepository rolePermissions;
    private final AdminSessionService sessions;
    private final AuditLogService audit;
    private final AppProperties props;

    public AdminAuthController(
            AdminUserRepository users,
            RolePermissionRepository rolePermissions,
            AdminSessionService sessions,
            AuditLogService audit,
            AppProperties props) {
        this.users = users;
        this.rolePermissions = rolePermissions;
        this.sessions = sessions;
        this.audit = audit;
        this.props = props;
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@Valid @RequestBody LoginRequest req) {
        String cleanUser = cleanText(req.username());
        String rawPass = req.password() != null ? req.password() : "";
        String cleanPass = cleanText(rawPass);
        String rawHash = AdminSessionService.sha256Hex(rawPass);
        String cleanHash = AdminSessionService.sha256Hex(cleanPass);

        return users.findByUsernameIgnoreCaseAndActiveTrue(cleanUser)
                .filter(u -> u.getPasswordHash().equalsIgnoreCase(rawHash)
                        || (!cleanPass.isEmpty() && u.getPasswordHash().equalsIgnoreCase(cleanHash)))
                .map(u -> {
                    String token = sessions.createSession(u);
                    var session = sessions.validate(token).orElse(null);
                    audit.log(session, "LOGIN", "AUTH", u.getId(), u.getFullName() + " signed in as " + u.getRole());

                    Map<String, Object> body = new LinkedHashMap<>();
                    body.put("userId", u.getId());
                    body.put("token", token);
                    body.put("tokenType", "Bearer");
                    body.put("expiresInSeconds", props.effectiveSessionTtlSeconds());
                    if (session != null) {
                        body.put("expiresAt", session.expiresAt().toString());
                    }
                    body.put("username", u.getUsername());
                    body.put("fullName", u.getFullName());
                    body.put("role", u.getRole());
                    attachPermissions(body, u.getRole());
                    return ResponseEntity.ok(body);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("message", "Invalid credentials or account has been deactivated.")));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(HttpServletRequest request) {
        String token = AdminSessionService.extractToken(request);
        return sessions.validate(token)
                .map(s -> {
                    Map<String, Object> body = new LinkedHashMap<>();
                    body.put("userId", s.userId());
                    body.put("username", s.username());
                    body.put("fullName", s.fullName());
                    body.put("role", s.role());
                    body.put("expiresAt", s.expiresAt().toString());
                    attachPermissions(body, s.role());
                    return ResponseEntity.ok(body);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "JWT token missing or expired")));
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
        sessions.validate(token).ifPresent(s -> audit.log(s, "LOGOUT", "AUTH", s.userId(), s.fullName() + " signed out"));
        sessions.revoke(token);
        return Map.of("loggedOut", true);
    }

    @PostMapping("/change-password")
    public ResponseEntity<Map<String, Object>> changePassword(
            HttpServletRequest request,
            @Valid @RequestBody ChangePasswordRequest req) {
        String token = AdminSessionService.extractToken(request);
        var sessionOpt = sessions.validate(token);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Unauthorized"));
        }
        AdminUser user = users.findById(sessionOpt.get().userId()).orElseThrow();
        if (!user.getPasswordHash().equalsIgnoreCase(AdminSessionService.sha256Hex(req.currentPassword()))) {
            return ResponseEntity.badRequest().body(Map.of("message", "Current password is incorrect."));
        }
        user.setPasswordHash(AdminSessionService.sha256Hex(cleanText(req.newPassword())));
        user.bumpTokenVersion();
        user.setUpdatedAt(LocalDateTime.now());
        users.save(user);
        audit.log(sessionOpt.get(), "CHANGE_PASSWORD", "STAFF_USER", user.getId(), "Password updated");
        return ResponseEntity.ok(Map.of("updated", true));
    }

    static String cleanText(String s) {
        if (s == null) return "";
        return s.replaceAll("[\\u00A0\\u200B-\\u200D\\uFEFF]", " ").strip();
    }
}
