package com.aarogyam.web;

import com.aarogyam.repo.RolePermissionRepository;
import java.util.HashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@RestControllerAdvice
public class WebConfig implements WebMvcConfigurer {
    private static final Logger log = LoggerFactory.getLogger(WebConfig.class);

    private final AppProperties props;
    private final AdminSessionService sessions;
    private final RolePermissionRepository rolePermissions;
    private final AuditLogService audit;

    public WebConfig(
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
        registry.addInterceptor(new ApiSecurityInterceptor(props, sessions, rolePermissions, audit))
                .addPathPatterns("/api/admin/**")
                .excludePathPatterns("/api/admin/auth/login");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> invalid(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new HashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(f -> errors.put(f.getField(), f.getDefaultMessage()));
        return errors;
    }

    @ExceptionHandler(Exception.class)
    @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
    public Map<String, String> handleUnexpected(Exception ex) {
        log.error("Unhandled API exception", ex);
        return Map.of("message", "An unexpected server error occurred. Please try again.");
    }
}
