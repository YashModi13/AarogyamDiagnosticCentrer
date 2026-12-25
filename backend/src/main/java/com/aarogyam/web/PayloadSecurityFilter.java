package com.aarogyam.web;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Request & JSON payload security filter:
 * - Blocks null bytes, path traversal (../), and SQLi probes in URLs / query strings.
 * - Blocks prototype pollution keys (__proto__, constructor.prototype) in JSON bodies.
 * - Blocks forbidden mass-assignment / privilege-escalation fields on self-service endpoints
 *   (e.g. injecting role, userId, active, tokenVersion, passwordHash into /api/admin/profile).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class PayloadSecurityFilter extends OncePerRequestFilter {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final int MAX_INSPECT_BYTES = 256 * 1024;

    private static final Set<String> PROTO_KEYS = Set.of("__proto__", "prototype");
    private static final Set<String> FORBIDDEN_PROFILE_KEYS = Set.of(
            "role", "userid", "id", "active", "isactive", "passwordhash", "tokenversion",
            "username", "failedloginattempts", "lockeduntil", "allowedpages", "allowedactions",
            "createdby", "createdat", "lastloginat", "twofactorenabled", "globaltwofactorenabled");
    private static final Set<String> FORBIDDEN_NOTIF_KEYS = Set.of("recipientuserid", "userid", "id");

    private static final List<Pattern> QUERY_SQLI_PATTERNS = List.of(
            Pattern.compile("\\bUNION\\s+(?:ALL\\s+)?SELECT\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile(";\\s*(?:DROP|DELETE|TRUNCATE|ALTER|EXEC)\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\b(?:pg_sleep|sleep|benchmark)\\s*\\(", Pattern.CASE_INSENSITIVE),
            Pattern.compile("'\\s*OR\\s+['\"]?\\d+['\"]?\\s*=\\s*['\"]?\\d+['\"]?\\s*(?:--|/\\*|$)", Pattern.CASE_INSENSITIVE));

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if ("OPTIONS".equalsIgnoreCase(req.getMethod())) {
            chain.doFilter(req, res);
            return;
        }

        // 1. Check URI & decoded query string for path traversal / null bytes / SQLi probes
        String uri = req.getRequestURI() != null ? req.getRequestURI() : "";
        String qs = req.getQueryString();
        String decodedUri = safeDecode(uri);
        if (decodedUri.indexOf('\0') >= 0 || decodedUri.contains("../") || decodedUri.contains("..\\")) {
            reject(res, HttpServletResponse.SC_BAD_REQUEST, "Blocked malformed request path.");
            return;
        }
        if (qs != null && !qs.isBlank()) {
            String decodedQs = safeDecode(qs);
            if (decodedQs.indexOf('\0') >= 0 || decodedQs.contains("../") || decodedQs.contains("..\\")) {
                reject(res, HttpServletResponse.SC_BAD_REQUEST, "Blocked malformed query parameters.");
                return;
            }
            for (Pattern p : QUERY_SQLI_PATTERNS) {
                if (p.matcher(decodedQs).find()) {
                    reject(res, HttpServletResponse.SC_BAD_REQUEST, "Blocked suspicious query parameter payload.");
                    return;
                }
            }
        }

        // 2. Inspect JSON request body on POST/PUT/PATCH (skip multipart & huge DB backup uploads)
        String method = req.getMethod().toUpperCase();
        String ct = req.getContentType() != null ? req.getContentType().toLowerCase() : "";
        boolean inspectBody = ("POST".equals(method) || "PUT".equals(method) || "PATCH".equals(method))
                && ct.contains("application/json")
                && !uri.startsWith("/api/admin/database/import")
                && req.getContentLengthLong() <= MAX_INSPECT_BYTES;

        if (!inspectBody) {
            chain.doFilter(req, res);
            return;
        }

        byte[] bodyBytes = req.getInputStream().readAllBytes();
        if (bodyBytes.length > 0 && bodyBytes.length <= MAX_INSPECT_BYTES) {
            String bodyText = new String(bodyBytes, StandardCharsets.UTF_8);
            if (bodyText.indexOf('\0') >= 0) {
                reject(res, HttpServletResponse.SC_BAD_REQUEST, "Blocked null byte in request payload.");
                return;
            }
            try {
                JsonNode root = JSON.readTree(bodyText);
                if (containsProtoKey(root)) {
                    reject(res, HttpServletResponse.SC_BAD_REQUEST, "Blocked unsafe JSON key in payload.");
                    return;
                }
                if (uri.startsWith("/api/admin/profile") && hasForbiddenKey(root, FORBIDDEN_PROFILE_KEYS)) {
                    reject(res, HttpServletResponse.SC_FORBIDDEN,
                            "Payload tampering blocked: protected account fields cannot be modified via profile API.");
                    return;
                }
                if (uri.startsWith("/api/admin/staff-notifications") && hasForbiddenKey(root, FORBIDDEN_NOTIF_KEYS)) {
                    reject(res, HttpServletResponse.SC_FORBIDDEN,
                            "Payload tampering blocked: notification recipient cannot be overridden.");
                    return;
                }
            } catch (Exception ignored) {
                // Let Spring's Jackson deserializer return standard 400 on invalid JSON syntax
            }
        }

        chain.doFilter(new CachedBodyRequestWrapper(req, bodyBytes), res);
    }

    private boolean containsProtoKey(JsonNode node) {
        if (node == null) return false;
        if (node.isObject()) {
            Iterator<Map.Entry<String, JsonNode>> it = node.fields();
            while (it.hasNext()) {
                var e = it.next();
                String k = e.getKey().toLowerCase();
                if (PROTO_KEYS.contains(k)) return true;
                if ("constructor".equals(k) && e.getValue().isObject() && e.getValue().has("prototype")) return true;
                if (containsProtoKey(e.getValue())) return true;
            }
        } else if (node.isArray()) {
            for (JsonNode child : node) {
                if (containsProtoKey(child)) return true;
            }
        }
        return false;
    }

    private boolean hasForbiddenKey(JsonNode node, Set<String> forbidden) {
        if (node == null || !node.isObject()) return false;
        Iterator<String> names = node.fieldNames();
        while (names.hasNext()) {
            if (forbidden.contains(names.next().toLowerCase())) {
                return true;
            }
        }
        return false;
    }

    private static String safeDecode(String s) {
        try {
            return URLDecoder.decode(s, StandardCharsets.UTF_8);
        } catch (Exception ex) {
            return s;
        }
    }

    private void reject(HttpServletResponse res, int status, String message) throws IOException {
        res.setStatus(status);
        res.setContentType("application/json");
        res.getWriter().write(JSON.writeValueAsString(Map.of("message", message)));
    }

    private static class CachedBodyRequestWrapper extends HttpServletRequestWrapper {
        private final byte[] body;

        CachedBodyRequestWrapper(HttpServletRequest req, byte[] body) {
            super(req);
            this.body = body;
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream bais = new ByteArrayInputStream(body);
            return new ServletInputStream() {
                @Override public boolean isFinished() { return bais.available() == 0; }
                @Override public boolean isReady() { return true; }
                @Override public void setReadListener(ReadListener l) {}
                @Override public int read() { return bais.read(); }
            };
        }

        @Override
        public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }
    }
}
