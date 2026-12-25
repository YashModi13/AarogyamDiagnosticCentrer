package com.aarogyam.web;

import com.aarogyam.repo.RolePermissionRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Zero-Trust Fail-Closed API Security Interceptor for /api/admin/**.
 * Enforces on EVERY request (backend source of truth):
 *  1. Valid bound JWT + active DB session + matching User-Agent & IP subnet.
 *  2. Trusted Origin validation on state-changing requests (blocks CSRF / unauthorized web origins).
 *  3. Default-Deny route matching (unknown /api/admin/** paths are denied for non-SUPER_ADMIN).
 *  4. Live DB Page + HTTP Method + Action permission check from admin.role_permission.
 *  5. Security audit logging on every denied/tampered access attempt.
 */
public class ApiSecurityInterceptor implements HandlerInterceptor {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Set<String> SAFE_METHODS = Set.of("GET", "HEAD", "OPTIONS");

    private record Rule(String page, String action) {}

    private final AppProperties props;
    private final AdminSessionService sessions;
    private final RolePermissionRepository rolePermissions;
    private final AuditLogService audit;

    public ApiSecurityInterceptor(
            AppProperties props,
            AdminSessionService sessions,
            RolePermissionRepository rolePermissions,
            AuditLogService audit) {
        this.props = props;
        this.sessions = sessions;
        this.rolePermissions = rolePermissions;
        this.audit = audit;
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) throws Exception {
        String method = req.getMethod().toUpperCase();
        if ("OPTIONS".equals(method)) return true;

        String path = req.getRequestURI();

        // Gate 1: Valid bound JWT + active DB session + UA/IP fingerprint match
        String token = AdminSessionService.extractToken(req);
        var sessionOpt = sessions.validate(token, req);
        if (sessionOpt.isEmpty()) {
            return deny(res, HttpServletResponse.SC_UNAUTHORIZED,
                    "Valid session token bound to your device is required.");
        }
        AdminSessionService.AdminSession session = sessionOpt.get();
        req.setAttribute("adminSession", session);

        // Gate 2: Origin allowlist check on state-changing requests (when Origin header is present)
        if (!SAFE_METHODS.contains(method)) {
            String origin = req.getHeader("Origin");
            if (origin != null && !origin.isBlank() && !isAllowedOrigin(origin.trim())) {
                audit.log(session, "UNTRUSTED_ORIGIN_BLOCKED", "SECURITY", session.userId(),
                        "Blocked " + method + " " + path + " from untrusted Origin: " + origin);
                return deny(res, HttpServletResponse.SC_FORBIDDEN, "Request origin is not permitted.");
            }
        }

        // Self-scoped & authenticated baseline endpoints (IDOR-safe via session.userId() inside controllers)
        if (isAuthenticatedSelfService(path)) {
            return true;
        }

        String role = session.role().toUpperCase();
        boolean isSuper = "SUPER_ADMIN".equals(role);
        if (isSuper) {
            return true;
        }

        // Gate 3 & 4: Default-Deny route + live DB Page + Action permission enforcement
        Rule rule = resolveRule(method, path);
        if (rule == null) {
            audit.log(session, "ACCESS_DENIED", "SECURITY", session.userId(),
                    "Default-deny blocked " + role + " on unmapped route " + method + " " + path);
            return deny(res, HttpServletResponse.SC_FORBIDDEN, "Access denied for this API endpoint.");
        }

        var permOpt = rolePermissions.findById(role);
        List<String> pages = permOpt.map(p -> p.pageList()).orElse(List.of("OVERVIEW"));
        List<String> actions = permOpt.map(p -> p.actionList()).orElse(List.of());

        if (rule.page() != null && !pages.contains(rule.page())) {
            audit.log(session, "ACCESS_DENIED", "SECURITY", session.userId(),
                    "Role " + role + " missing page [" + rule.page() + "] for " + method + " " + path);
            return deny(res, HttpServletResponse.SC_FORBIDDEN,
                    "Role " + role + " does not have access to " + rule.page() + ".");
        }

        if (rule.action() != null && !actions.contains(rule.action())) {
            audit.log(session, "ACCESS_DENIED", "SECURITY", session.userId(),
                    "Role " + role + " missing action [" + rule.action() + "] for " + method + " " + path);
            return deny(res, HttpServletResponse.SC_FORBIDDEN,
                    "Role " + role + " does not have permission (" + rule.action() + ") for this action.");
        }

        return true;
    }

    private boolean isAuthenticatedSelfService(String path) {
        return path.equals("/api/admin/auth/me")
                || path.equals("/api/admin/auth/logout")
                || path.equals("/api/admin/auth/change-password")
                || path.equals("/api/admin/lookups")
                || path.equals("/api/admin/themes")
                || path.startsWith("/api/admin/profile")
                || path.startsWith("/api/admin/staff-notifications");
    }

    private Rule resolveRule(String method, String path) {
        boolean isWrite = !SAFE_METHODS.contains(method);
        boolean isDelete = "DELETE".equals(method);

        if (path.startsWith("/api/admin/overview")) return new Rule("OVERVIEW", null);
        if (path.equals("/api/admin/staff-options")) return new Rule(null, "ASSIGN_STAFF");

        if (path.startsWith("/api/admin/users")) {
            return new Rule("USERS", isWrite ? "MANAGE_USERS" : null);
        }
        if (path.startsWith("/api/admin/role-permissions")) {
            return isWrite ? null : new Rule("USERS", null); // Writes restricted to SUPER_ADMIN only
        }
        if (path.startsWith("/api/admin/activity-logs")) {
            return isWrite ? null : new Rule("AUDIT_LOGS", "VIEW_AUDIT_LOGS"); // Audit trail is immutable
        }

        if (path.startsWith("/api/admin/database")) {
            if (path.equals("/api/admin/database/export")) return new Rule("DB_BACKUP", "EXPORT_DATABASE");
            if (path.equals("/api/admin/database/preview") || path.equals("/api/admin/database/import")) {
                return new Rule("DB_BACKUP", "IMPORT_DATABASE");
            }
            if (path.equals("/api/admin/database/restart")) return new Rule("DB_BACKUP", "RESTART_BACKEND");
            return new Rule("DB_BACKUP", null); // summary & history
        }

        if (path.startsWith("/api/admin/cms/home-sections") || path.startsWith("/api/admin/cms/hero-slides")) {
            return new Rule("CMS_SECTIONS", isWrite ? "MANAGE_CMS" : null);
        }
        if (path.startsWith("/api/admin/cms/settings") || path.startsWith("/api/admin/cms/nav-links")) {
            return new Rule("CMS_SETTINGS", isWrite ? "MANAGE_CMS" : null);
        }
        if (path.startsWith("/api/admin/cms")) {
            return new Rule("CMS_CONTENT", isWrite ? "MANAGE_CMS" : null);
        }

        if (path.startsWith("/api/admin/packages")) return new Rule("PACKAGES", isWrite ? "MANAGE_CATALOG" : null);
        if (path.startsWith("/api/admin/tests")) return new Rule("TESTS", isWrite ? "MANAGE_CATALOG" : null);
        if (path.startsWith("/api/admin/categories")) return new Rule("CATEGORIES", isWrite ? "MANAGE_CATALOG" : null);
        if (path.startsWith("/api/admin/offers")) return new Rule("OFFERS", isWrite ? "MANAGE_CATALOG" : null);

        if (path.startsWith("/api/admin/messaging-config")) {
            return new Rule("MESSAGES", isWrite ? "MANAGE_GATEWAY" : null);
        }
        if (path.startsWith("/api/admin/notifications")) {
            return new Rule("MESSAGES", isWrite ? "AUTO_SEND" : null);
        }
        if (path.startsWith("/api/admin/message-logs")) {
            return isWrite ? null : new Rule("MESSAGES", null);
        }
        if (path.startsWith("/api/admin/message-templates")) {
            if (path.endsWith("/preview")) return new Rule("MESSAGES", null);
            return new Rule("MESSAGES", isWrite ? "MANAGE_TEMPLATES" : null);
        }

        if (path.startsWith("/api/admin/inquiries")) {
            return new Rule("INQUIRIES", isWrite ? "MANAGE_INQUIRIES" : null);
        }
        if (path.startsWith("/api/admin/prescriptions")) {
            if (isDelete) return new Rule("PRESCRIPTIONS", "DELETE_PRESCRIPTION");
            return new Rule("PRESCRIPTIONS", null);
        }
        if (path.startsWith("/api/admin/bookings")) {
            if (path.endsWith("/assign")) return new Rule("BOOKINGS", "ASSIGN_STAFF");
            if (isDelete) return new Rule("BOOKINGS", "DELETE_BOOKING");
            if (path.endsWith("/message-sent") || path.endsWith("/auto-retry")) return new Rule("BOOKINGS", "AUTO_SEND");
            return new Rule("BOOKINGS", null);
        }

        // Default deny for any unmapped /api/admin/** path
        return null;
    }

    private boolean isAllowedOrigin(String origin) {
        String[] origins = props.effectiveCorsOrigins();
        if (origins.length == 0) return false;
        return Arrays.stream(origins)
                .anyMatch(pattern -> {
                    if (pattern.equalsIgnoreCase(origin)) return true;
                    if (pattern.contains("*")) {
                        String regex = "^" + pattern.replace(".", "\\.").replace("*", "[^/]+") + "$";
                        return origin.matches(regex);
                    }
                    return false;
                });
    }

    private boolean deny(HttpServletResponse res, int status, String msg) throws Exception {
        res.setStatus(status);
        res.setContentType("application/json");
        res.getWriter().write(JSON.writeValueAsString(Map.of("message", msg)));
        return false;
    }
}
