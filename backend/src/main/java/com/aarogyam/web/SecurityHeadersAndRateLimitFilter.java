package com.aarogyam.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Adds OWASP-recommended HTTP security headers and lightweight sliding-window IP rate limiting
 * on authentication and sensitive public endpoints to mitigate brute-force and abuse (VAPT).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class SecurityHeadersAndRateLimitFilter extends OncePerRequestFilter {
    private static final long WINDOW_MS = 60_000L;
    private static final int LOGIN_LIMIT_PER_MIN = 20;
    private static final int PUBLIC_WRITE_LIMIT_PER_MIN = 30;
    private static final int TRACK_LIMIT_PER_MIN = 40;
    private static final int MAX_BUCKETS = 10_000;

    private record Bucket(long windowStart, AtomicInteger count) {}
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();
    private final AppProperties props;

    public SecurityHeadersAndRateLimitFilter(AppProperties props) {
        this.props = props;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        // OWASP Security Headers
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("X-Frame-Options", "DENY");
        res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
        res.setHeader("X-XSS-Protection", "0");
        res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
        if (!props.isLocal()) {
            res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
        }

        String path = req.getRequestURI();
        if (path.startsWith("/api/admin/")) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
            res.setHeader("Pragma", "no-cache");
        }

        // Skip rate limiting on CORS preflight
        if (!"OPTIONS".equalsIgnoreCase(req.getMethod())) {
            int limit = rateLimitFor(req.getMethod(), path);
            if (limit > 0) {
                String clientIp = resolveClientIp(req);
                String key = clientIp + "|" + rateGroupFor(path);
                if (isRateLimited(key, limit)) {
                    res.setStatus(429);
                    res.setContentType("application/json");
                    res.getWriter().write("{\"message\":\"Too many requests. Please wait a minute and try again.\"}");
                    return;
                }
            }
        }

        chain.doFilter(req, res);
    }

    private int rateLimitFor(String method, String path) {
        if ("POST".equalsIgnoreCase(method) && (
                path.equals("/api/admin/auth/login")
                || path.equals("/api/admin/auth/verify-otp")
                || path.equals("/api/admin/auth/resend-otp"))) {
            return props.getSecurity().getLoginRateLimitPerMin();
        }
        if ("GET".equalsIgnoreCase(method) && path.equals("/api/bookings/track")) {
            return props.getSecurity().getTrackRateLimitPerMin();
        }
        if ("POST".equalsIgnoreCase(method) && (path.equals("/api/bookings") || path.equals("/api/prescriptions") || path.equals("/api/inquiries"))) {
            return props.getSecurity().getPublicWriteRateLimitPerMin();
        }
        return 0;
    }

    private String rateGroupFor(String path) {
        if (path.startsWith("/api/admin/auth/")) return "LOGIN";
        if (path.equals("/api/bookings/track")) return "TRACK";
        return "PUBLIC_WRITE";
    }

    private boolean isRateLimited(String key, int maxPerMin) {
        long now = System.currentTimeMillis();
        if (buckets.size() > MAX_BUCKETS) {
            buckets.entrySet().removeIf(e -> now - e.getValue().windowStart() > WINDOW_MS);
        }
        Bucket b = buckets.compute(key, (k, existing) -> {
            if (existing == null || now - existing.windowStart() >= WINDOW_MS) {
                return new Bucket(now, new AtomicInteger(1));
            }
            existing.count().incrementAndGet();
            return existing;
        });
        return b.count().get() > maxPerMin;
    }

    private static String resolveClientIp(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        return req.getRemoteAddr() != null ? req.getRemoteAddr() : "unknown";
    }
}
