package com.aarogyam.web;

import com.aarogyam.repo.RolePermissionRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@RestControllerAdvice
public class WebConfig implements WebMvcConfigurer {
    private final AppProperties props;
    private final AdminSessionService sessions;
    private final RolePermissionRepository rolePermissions;

    public WebConfig(AppProperties props, AdminSessionService sessions, RolePermissionRepository rolePermissions) {
        this.props = props;
        this.sessions = sessions;
        this.rolePermissions = rolePermissions;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String activeCors = props.activeEnv().getCorsOrigin();
        if (activeCors == null || activeCors.isBlank()) {
            activeCors = props.getCorsOrigin();
        }
        if (activeCors == null || activeCors.isBlank()) {
            activeCors = "http://localhost:4200,http://localhost:4300";
        }
        String[] origins = java.util.Arrays.stream(activeCors.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toArray(String[]::new);
        registry.addMapping("/api/**")
                .allowedOriginPatterns(origins)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .exposedHeaders("Content-Disposition");
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) throws Exception {
                if ("OPTIONS".equalsIgnoreCase(req.getMethod())) return true;
                String token = AdminSessionService.extractToken(req);
                var sessionOpt = sessions.validate(token);
                if (sessionOpt.isEmpty()) {
                    res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    res.setContentType("application/json");
                    res.getWriter().write("{\"message\":\"Valid JWT token required for Admin/Staff APIs\"}");
                    return false;
                }
                AdminSessionService.AdminSession session = sessionOpt.get();
                req.setAttribute("adminSession", session);

                String path = req.getRequestURI();
                String role = session.role().toUpperCase();
                var permOpt = rolePermissions.findById(role);
                List<String> pages = permOpt.map(p -> p.pageList()).orElse(List.of("OVERVIEW"));
                List<String> actions = permOpt.map(p -> p.actionList()).orElse(List.of());

                String requiredPage = requiredPageForPath(path);
                if (requiredPage != null && !pages.contains(requiredPage)) {
                    return forbid(res, "Role " + role + " does not have access to " + requiredPage + ".");
                }
                if (path.equals("/api/admin/staff-options") && !actions.contains("ASSIGN_STAFF")) {
                    return forbid(res, "Role " + role + " cannot view staff assignment list.");
                }
                return true;
            }

            private String requiredPageForPath(String path) {
                if (path.startsWith("/api/admin/users") || path.startsWith("/api/admin/role-permissions")) return "USERS";
                if (path.startsWith("/api/admin/activity-logs")) return "AUDIT_LOGS";
                if (path.startsWith("/api/admin/database")) return "DB_BACKUP";
                if (path.startsWith("/api/admin/cms/home-sections") || path.startsWith("/api/admin/cms/hero-slides")) return "CMS_SECTIONS";
                if (path.startsWith("/api/admin/cms/settings") || path.startsWith("/api/admin/cms/nav-links")) return "CMS_SETTINGS";
                if (path.startsWith("/api/admin/cms")) return "CMS_CONTENT";
                if (path.startsWith("/api/admin/packages")) return "PACKAGES";
                if (path.startsWith("/api/admin/tests")) return "TESTS";
                if (path.startsWith("/api/admin/categories")) return "CATEGORIES";
                if (path.startsWith("/api/admin/offers")) return "OFFERS";
                if (path.startsWith("/api/admin/inquiries")) return "INQUIRIES";
                if (path.startsWith("/api/admin/notifications") || path.startsWith("/api/admin/messaging-config")) return "MESSAGES";
                if (path.startsWith("/api/admin/prescriptions")) return "PRESCRIPTIONS";
                if (path.startsWith("/api/admin/bookings")) return "BOOKINGS";
                if (path.startsWith("/api/admin/overview")) return "OVERVIEW";
                return null;
            }

            private boolean forbid(HttpServletResponse res, String msg) throws Exception {
                res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                res.setContentType("application/json");
                res.getWriter().write("{\"message\":\"" + msg + "\"}");
                return false;
            }
        }).addPathPatterns("/api/admin/**").excludePathPatterns("/api/admin/auth/login");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> invalid(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new HashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(f -> errors.put(f.getField(), f.getDefaultMessage()));
        return errors;
    }
}
