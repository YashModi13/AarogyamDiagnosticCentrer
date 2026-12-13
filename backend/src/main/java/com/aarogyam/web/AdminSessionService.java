package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import com.aarogyam.repo.AdminUserRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Service;

/**
 * Stateless HS256 JWT token service for Staff/Admin APIs (/api/admin/**).
 * Verifies DB active flag + tokenVersion so changing username/password or deactivating
 * a user immediately invalidates all previously active sessions.
 */
@Service
public class AdminSessionService {
    public record AdminSession(Long userId, String username, String fullName, String role, Instant expiresAt) {}

    private static final String DEFAULT_SECRET = "AarogyamDiagnosticCentrePatan384265JwtSecretKey2026!";
    private static final Base64.Encoder B64_ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64_DEC = Base64.getUrlDecoder();

    private final AppProperties props;
    private final AdminUserRepository users;
    private final ObjectMapper mapper;
    private final Map<String, Long> revokedJtis = new ConcurrentHashMap<>();

    public AdminSessionService(AppProperties props, AdminUserRepository users, ObjectMapper mapper) {
        this.props = props;
        this.users = users;
        this.mapper = mapper;
    }

    public static String extractToken(HttpServletRequest req) {
        String auth = req.getHeader("Authorization");
        if (auth != null && auth.regionMatches(true, 0, "Bearer ", 0, 7)) {
            String bearer = auth.substring(7).trim();
            if (!bearer.isEmpty()) return bearer;
        }
        String legacy = req.getHeader("X-Admin-Token");
        if (legacy != null && !legacy.isBlank()) return legacy.trim();
        String queryToken = req.getParameter("token");
        return queryToken != null ? queryToken.trim() : "";
    }

    public String createSession(AdminUser user) {
        long now = Instant.now().getEpochSecond();
        long ttl = props.effectiveSessionTtlSeconds();
        long exp = now + ttl;

        Map<String, Object> header = Map.of("alg", "HS256", "typ", "JWT");
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", user.getUsername());
        payload.put("uid", user.getId());
        payload.put("ver", user.getTokenVersion());
        payload.put("name", user.getFullName());
        payload.put("role", user.getRole());
        payload.put("jti", UUID.randomUUID().toString());
        payload.put("iat", now);
        payload.put("exp", exp);

        try {
            String h = B64_ENC.encodeToString(mapper.writeValueAsBytes(header));
            String p = B64_ENC.encodeToString(mapper.writeValueAsBytes(payload));
            String signingInput = h + "." + p;
            String sig = B64_ENC.encodeToString(hmacSha256(signingInput));
            return signingInput + "." + sig;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to sign JWT", e);
        }
    }

    public Optional<AdminSession> validate(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        String raw = token.trim();
        if (raw.regionMatches(true, 0, "Bearer ", 0, 7)) {
            raw = raw.substring(7).trim();
        }
        String[] parts = raw.split("\\.");
        if (parts.length != 3) return Optional.empty();

        try {
            byte[] expectedSig = hmacSha256(parts[0] + "." + parts[1]);
            byte[] providedSig = B64_DEC.decode(parts[2]);
            if (!MessageDigest.isEqual(expectedSig, providedSig)) {
                return Optional.empty();
            }

            Map<String, Object> claims = mapper.readValue(
                    B64_DEC.decode(parts[1]),
                    new TypeReference<Map<String, Object>>() {});

            long now = Instant.now().getEpochSecond();
            long exp = asLong(claims.get("exp"));
            if (exp <= now) return Optional.empty();

            String jti = claims.get("jti") != null ? String.valueOf(claims.get("jti")) : "";
            if (!jti.isEmpty() && revokedJtis.containsKey(jti)) {
                return Optional.empty();
            }

            long userId = asLong(claims.get("uid"));
            long tokenVer = asLong(claims.get("ver"));
            String sub = claims.get("sub") != null ? String.valueOf(claims.get("sub")) : "";
            if (userId <= 0 || tokenVer <= 0) return Optional.empty();

            Optional<AdminUser> userOpt = users.findById(userId).filter(AdminUser::isActive);
            if (userOpt.isEmpty()) return Optional.empty();
            AdminUser u = userOpt.get();

            // Immediately reject old active sessions if username/password changed or account deactivated
            if (tokenVer != u.getTokenVersion() || !sub.equalsIgnoreCase(u.getUsername())) {
                return Optional.empty();
            }

            return Optional.of(new AdminSession(
                    u.getId(),
                    u.getUsername(),
                    u.getFullName(),
                    u.getRole(),
                    Instant.ofEpochSecond(exp)));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    public void revoke(String token) {
        if (token == null || token.isBlank()) return;
        try {
            String raw = token.trim();
            if (raw.regionMatches(true, 0, "Bearer ", 0, 7)) {
                raw = raw.substring(7).trim();
            }
            String[] parts = raw.split("\\.");
            if (parts.length != 3) return;
            Map<String, Object> claims = mapper.readValue(
                    B64_DEC.decode(parts[1]),
                    new TypeReference<Map<String, Object>>() {});
            String jti = claims.get("jti") != null ? String.valueOf(claims.get("jti")) : "";
            long exp = asLong(claims.get("exp"));
            long now = Instant.now().getEpochSecond();
            revokedJtis.entrySet().removeIf(e -> e.getValue() < now);
            if (!jti.isEmpty() && exp > now) {
                revokedJtis.put(jti, exp);
            }
        } catch (Exception ignored) {
        }
    }

    public void revokeByUserId(Long userId) {
        if (userId == null) return;
        users.findById(userId).ifPresent(u -> {
            u.bumpTokenVersion();
            users.save(u);
        });
    }

    private byte[] hmacSha256(String data) throws Exception {
        String secret = props.getJwtSecret() != null && !props.getJwtSecret().isBlank()
                ? props.getJwtSecret().trim()
                : DEFAULT_SECRET;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
    }

    private static long asLong(Object val) {
        if (val instanceof Number n) return n.longValue();
        if (val == null) return 0L;
        try { return Long.parseLong(String.valueOf(val)); } catch (Exception e) { return 0L; }
    }

    public static String sha256Hex(String raw) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] bytes = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : bytes) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
