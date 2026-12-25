package com.aarogyam.web;

import com.aarogyam.model.ActivityLog;
import com.aarogyam.model.AdminUser;
import com.aarogyam.model.RolePermission;
import com.aarogyam.repo.ActivityLogRepository;
import com.aarogyam.repo.AdminUserRepository;
import com.aarogyam.repo.RolePermissionRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class AdminUsersController {
    private static final Set<String> VALID_ROLES = Set.of(
            "SUPER_ADMIN", "ADMIN", "PHLEBOTOMIST", "LAB_TECHNICIAN", "PATHOLOGIST");

    private static final java.util.regex.Pattern EMAIL_RE =
            java.util.regex.Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final java.util.regex.Pattern MOBILE_10_RE =
            java.util.regex.Pattern.compile("^[6-9]\\d{9}$");

    public record CreateUserBody(
            @NotBlank String username,
            @NotBlank String fullName,
            @NotBlank String phone,
            @NotBlank String role,
            @NotBlank String password,
            Boolean twoFactorEnabled) {}

    public record UpdateUserBody(
            @NotBlank String username,
            @NotBlank String fullName,
            @NotBlank String phone,
            @NotBlank String role,
            String newPassword,
            Boolean twoFactorEnabled) {}

    public record ActiveBody(boolean active) {}
    public record TwoFactorBody(boolean twoFactorEnabled) {}

    private final AdminUserRepository users;
    private final ActivityLogRepository logs;
    private final RolePermissionRepository rolePermissions;
    private final AdminSessionService sessions;
    private final AuditLogService audit;
    private final AppProperties props;

    public AdminUsersController(
            AdminUserRepository users,
            ActivityLogRepository logs,
            RolePermissionRepository rolePermissions,
            AdminSessionService sessions,
            AuditLogService audit,
            AppProperties props) {
        this.users = users;
        this.logs = logs;
        this.rolePermissions = rolePermissions;
        this.sessions = sessions;
        this.audit = audit;
        this.props = props;
    }

    @GetMapping("/staff-options")
    public List<Map<String, Object>> staffOptions() {
        return users.findByActiveTrueOrderByRoleAscFullNameAsc().stream()
                .map(u -> Map.<String, Object>of(
                        "id", u.getId(),
                        "fullName", u.getFullName(),
                        "role", u.getRole(),
                        "phone", u.getPhone() != null ? u.getPhone() : ""))
                .toList();
    }

    @GetMapping("/users")
    public Object listUsers(
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status) {
        if (limit == null && offset == null) {
            return users.findAllByOrderByIdAsc();
        }
        Specification<AdminUser> spec = (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            if (role != null && !role.isBlank() && !"ALL".equalsIgnoreCase(role)) {
                preds.add(cb.equal(cb.upper(root.get("role")), role.trim().toUpperCase()));
            }
            if ("ACTIVE".equalsIgnoreCase(status)) preds.add(cb.isTrue(root.get("active")));
            if ("INACTIVE".equalsIgnoreCase(status)) preds.add(cb.isFalse(root.get("active")));
            return cb.and(preds.toArray(new Predicate[0]));
        };
        var pageReq = OffsetLimitPageable.of(limit, offset, props, Sort.by("id").ascending());
        Page<AdminUser> page = users.findAll(spec, pageReq);
        return PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset());
    }

    @PostMapping("/users")
    public ResponseEntity<?> createUser(@Valid @RequestBody CreateUserBody body, HttpServletRequest req) {
        String role = body.role().trim().toUpperCase();
        if (!VALID_ROLES.contains(role)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid role: " + role));
        }
        String uname = AdminAuthController.cleanText(body.username()).toLowerCase();
        String cleanPhone = normalizeMobile10(body.phone());
        String rawPass = AdminAuthController.cleanText(body.password());
        if (!EMAIL_RE.matcher(uname).matches()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid Email ID (e.g. name@domain.com)."));
        }
        if (!MOBILE_10_RE.matcher(cleanPhone).matches()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid 10-digit mobile number starting with 6-9."));
        }
        if (rawPass.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Password cannot be blank."));
        }
        String strengthErr = PasswordSecurityUtil.validateStrength(rawPass);
        if (strengthErr != null) {
            return ResponseEntity.badRequest().body(Map.of("message", strengthErr));
        }
        if (users.existsByUsernameIgnoreCase(uname)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Email ID already exists."));
        }
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");

        AdminUser u = new AdminUser();
        u.setUsername(uname);
        u.setFullName(AdminAuthController.cleanText(body.fullName()));
        u.setPhone(cleanPhone);
        u.setRole(role);
        u.setTwoFactorEnabled(body.twoFactorEnabled() == null || body.twoFactorEnabled());
        u.setPasswordHash(PasswordSecurityUtil.hashPassword(rawPass));
        u.setActive(true);
        u.setCreatedBy(actor != null ? actor.username() : "SUPER_ADMIN");
        AdminUser saved = users.save(u);

        audit.log(req, "CREATE_USER", "STAFF_USER", saved.getId(),
                "Created " + saved.getRole() + " account: " + saved.getFullName() + " (" + saved.getUsername() + ")");
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/users/{id}")
    public ResponseEntity<?> updateUser(@PathVariable Long id, @Valid @RequestBody UpdateUserBody body, HttpServletRequest req) {
        String role = body.role().trim().toUpperCase();
        if (!VALID_ROLES.contains(role)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid role: " + role));
        }
        var opt = users.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        AdminUser u = opt.get();
        boolean credsChanged = false;
        String uname = AdminAuthController.cleanText(body.username()).toLowerCase();
        String cleanPhone = normalizeMobile10(body.phone());
        if (!EMAIL_RE.matcher(uname).matches()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid Email ID (e.g. name@domain.com)."));
        }
        if (!MOBILE_10_RE.matcher(cleanPhone).matches()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Enter a valid 10-digit mobile number starting with 6-9."));
        }
        if (!uname.equalsIgnoreCase(u.getUsername())) {
            if (users.existsByUsernameIgnoreCase(uname)) {
                return ResponseEntity.status(HttpStatus.CONFLICT)
                        .body(Map.of("message", "Email ID already exists."));
            }
            u.setUsername(uname);
            credsChanged = true;
        }
        if ("SUPER_ADMIN".equalsIgnoreCase(u.getRole()) && !"SUPER_ADMIN".equalsIgnoreCase(role) && u.isActive()) {
            long activeSupers = users.findByActiveTrueOrderByRoleAscFullNameAsc().stream()
                    .filter(su -> "SUPER_ADMIN".equalsIgnoreCase(su.getRole())).count();
            if (activeSupers <= 1) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Cannot demote the last active SUPER_ADMIN account."));
            }
        }
        u.setFullName(AdminAuthController.cleanText(body.fullName()));
        u.setPhone(cleanPhone);
        u.setRole(role);
        if (body.twoFactorEnabled() != null) {
            u.setTwoFactorEnabled(body.twoFactorEnabled());
        }
        String cleanNewPass = AdminAuthController.cleanText(body.newPassword());
        if (!cleanNewPass.isEmpty()) {
            String strengthErr = PasswordSecurityUtil.validateStrength(cleanNewPass);
            if (strengthErr != null) {
                return ResponseEntity.badRequest().body(Map.of("message", strengthErr));
            }
            u.setPasswordHash(PasswordSecurityUtil.hashPassword(cleanNewPass));
            credsChanged = true;
        }
        if (credsChanged) {
            u.bumpTokenVersion();
        }
        u.setUpdatedAt(LocalDateTime.now());
        AdminUser saved = users.save(u);
        if (credsChanged) {
            sessions.revokeByUserId(saved.getId(), "ADMIN_CREDENTIALS_UPDATED");
        }

        audit.log(req, "UPDATE_USER", "STAFF_USER", saved.getId(),
                "Updated staff user " + saved.getFullName() + " (" + saved.getUsername() + " / " + saved.getRole() + ")"
                        + (credsChanged ? " [active sessions deactivated]" : ""));
        return ResponseEntity.ok(saved);
    }

    @PatchMapping("/users/{id}/active")
    public ResponseEntity<?> setUserActive(@PathVariable Long id, @RequestBody ActiveBody body, HttpServletRequest req) {
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        if (actor != null && actor.userId().equals(id) && !body.active()) {
            return ResponseEntity.badRequest().body(Map.of("message", "You cannot deactivate your own SUPER_ADMIN account."));
        }
        var opt = users.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();

        AdminUser u = opt.get();
        if (!body.active() && "SUPER_ADMIN".equalsIgnoreCase(u.getRole()) && u.isActive()) {
            long activeSupers = users.findByActiveTrueOrderByRoleAscFullNameAsc().stream()
                    .filter(su -> "SUPER_ADMIN".equalsIgnoreCase(su.getRole())).count();
            if (activeSupers <= 1) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Cannot deactivate the last active SUPER_ADMIN account."));
            }
        }
        u.setActive(body.active());
        u.setUpdatedAt(LocalDateTime.now());
        AdminUser saved = users.save(u);

        if (!body.active()) {
            sessions.revokeByUserId(id);
        }
        audit.log(req, body.active() ? "ACTIVATE_USER" : "DEACTIVATE_USER", "STAFF_USER", saved.getId(),
                (body.active() ? "Activated " : "Deactivated (inactive) ") + saved.getFullName() + " (" + saved.getRole() + ")");
        return ResponseEntity.ok(saved);
    }

    @PatchMapping("/users/{id}/two-factor")
    public ResponseEntity<?> setUserTwoFactor(@PathVariable Long id, @RequestBody TwoFactorBody body, HttpServletRequest req) {
        var opt = users.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        AdminUser u = opt.get();
        u.setTwoFactorEnabled(body.twoFactorEnabled());
        u.setUpdatedAt(LocalDateTime.now());
        AdminUser saved = users.save(u);
        audit.log(req, "UPDATE_USER_2FA", "STAFF_USER", saved.getId(),
                "Set 2FA (Email OTP) " + (body.twoFactorEnabled() ? "ENABLED" : "DISABLED") + " for " + saved.getUsername());
        return ResponseEntity.ok(saved);
    }

    private static String normalizeMobile10(String raw) {
        if (raw == null) return "";
        String digits = raw.replaceAll("\\D", "");
        if (digits.length() == 12 && digits.startsWith("91")) digits = digits.substring(2);
        if (digits.length() == 11 && digits.startsWith("0")) digits = digits.substring(1);
        return digits;
    }

    @GetMapping("/activity-logs")
    public Object activityLogs(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset) {
        if (limit == null && offset == null) {
            return logs.findTop200ByOrderByCreatedAtDescIdDesc().stream()
                    .filter(l -> role == null || role.isBlank() || "ALL".equalsIgnoreCase(role) || role.equalsIgnoreCase(l.getActorRole()))
                    .filter(l -> entityType == null || entityType.isBlank() || "ALL".equalsIgnoreCase(entityType) || entityType.equalsIgnoreCase(l.getEntityType()))
                    .toList();
        }
        Specification<ActivityLog> spec = (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            if (role != null && !role.isBlank() && !"ALL".equalsIgnoreCase(role)) {
                preds.add(cb.equal(cb.upper(root.get("actorRole")), role.trim().toUpperCase()));
            }
            if (entityType != null && !entityType.isBlank() && !"ALL".equalsIgnoreCase(entityType)) {
                preds.add(cb.equal(cb.upper(root.get("entityType")), entityType.trim().toUpperCase()));
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };
        var pageReq = OffsetLimitPageable.of(limit, offset, props, Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Page<ActivityLog> page = logs.findAll(spec, pageReq);
        return PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset());
    }

    @GetMapping("/role-permissions")
    public List<RolePermission> rolePermissions() {
        return rolePermissions.findByActiveTrueOrderByRoleCodeAsc();
    }

    @PutMapping("/role-permissions/{roleCode}")
    public ResponseEntity<?> updateRolePermission(
            @PathVariable String roleCode,
            @RequestBody RolePermission body,
            HttpServletRequest req) {
        String code = roleCode.trim().toUpperCase();
        var opt = rolePermissions.findById(code);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        RolePermission rp = opt.get();
        if (body.getRoleTitle() != null && !body.getRoleTitle().isBlank()) rp.setRoleTitle(body.getRoleTitle().trim());
        if (body.getWorkScope() != null) rp.setWorkScope(body.getWorkScope().trim());
        if (body.getAllowedPages() != null && !"SUPER_ADMIN".equals(code)) rp.setAllowedPages(body.getAllowedPages().trim());
        if (body.getAllowedActions() != null && !"SUPER_ADMIN".equals(code)) rp.setAllowedActions(body.getAllowedActions().trim());
        RolePermission saved = rolePermissions.save(rp);
        audit.log(req, "UPDATE_ROLE_PERMISSION", "ROLE_PERMISSION", null,
                "Updated role " + code + " pages -> " + saved.getAllowedPages());
        return ResponseEntity.ok(saved);
    }
}
