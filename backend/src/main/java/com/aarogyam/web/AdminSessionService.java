package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import com.aarogyam.model.UserSession;
import com.aarogyam.repo.AdminUserRepository;
import com.aarogyam.repo.UserSessionRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Service;

/**
 * Zero-Trust HS256 JWT + DB-backed session service for Staff/Admin APIs (/api/admin/**).
 * - Binds every token to a PostgreSQL session row (admin.user_session).
 * - Binds User-Agent hash (uah) and IP subnet hash (iph) inside BOTH the JWT and DB.
 * - Immediately detects & revokes copied/replayed tokens used from another browser, tool, or network.
 * - Verifies DB active flag + tokenVersion so credential changes or deactivation revoke all sessions instantly.
 */
@Service
public class AdminSessionService {
    public record AdminSession(Long userId, String username, String fullName, String role, String jti, Instant expiresAt) {}

    private static final String DEFAULT_SECRET = "AarogyamDiagnosticCentrePatan384265JwtSecretKey2026!";
    private static final Base64.Encoder B64_ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64_DEC = Base64.getUrlDecoder();

    private final AppProperties props;
    private final AdminUserRepository users;
    private final UserSessionRepository sessionRepo;
    private final StaffNotificationService staffNotifications;
    private final AuditLogService audit;
    private final ObjectMapper mapper;
    private final Map<String, Long> revokedJtis = new ConcurrentHashMap<>();

    public AdminSessionService(
            AppProperties props,
            AdminUserRepository users,
            UserSessionRepository sessionRepo,
            StaffNotificationService staffNotifications,
            AuditLogService audit,
            ObjectMapper mapper) {
        this.props = props;
        this.users = users;
        this.sessionRepo = sessionRepo;
        this.staffNotifications = staffNotifications;
        this.audit = audit;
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
        // Only allow query param token on binary file download endpoint
        if (req.getRequestURI() != null && req.getRequestURI().endsWith("/file")) {
            String queryToken = req.getParameter("token");
            return queryToken != null ? queryToken.trim() : "";
        }
        return "";
    }

    public String createSession(AdminUser user) {
        return createSession(user, null);
    }

    public String createSession(AdminUser user, HttpServletRequest req) {
        long now = Instant.now().getEpochSecond();
        long ttl = props.effectiveSessionTtlSeconds();
        long exp = now + ttl;
        String jti = UUID.randomUUID().toString();

        String uaHash = req != null ? hashUserAgent(req) : sha256Hex("INTERNAL");
        String clientIp = req != null ? resolveClientIp(req) : "local";
        String ipSubnetHash = hashIpSubnet(clientIp);

        // Persist session in PostgreSQL so revocation & replay detection survive restarts and multi-instance deploys
        UserSession dbSession = new UserSession();
        dbSession.setJti(jti);
        dbSession.setUserId(user.getId());
        dbSession.setUsername(user.getUsername());
        dbSession.setRole(user.getRole());
        dbSession.setUaHash(uaHash);
        dbSession.setIpSubnetHash(ipSubnetHash);
        dbSession.setLastIp(clientIp);
        dbSession.setExpiresAt(LocalDateTime.ofInstant(Instant.ofEpochSecond(exp), ZoneOffset.UTC));
        dbSession.setRevoked(false);
        sessionRepo.save(dbSession);

        Map<String, Object> header = Map.of("alg", "HS256", "typ", "JWT");
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", user.getUsername());
        payload.put("uid", user.getId());
        payload.put("ver", user.getTokenVersion());
        payload.put("name", user.getFullName());
        payload.put("role", user.getRole());
        payload.put("jti", jti);
        payload.put("uah", uaHash);
        payload.put("iph", ipSubnetHash);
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
        return validate(token, null);
    }

    public Optional<AdminSession> validate(String token, HttpServletRequest req) {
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
            if (jti.isEmpty() || revokedJtis.containsKey(jti)) {
                return Optional.empty();
            }

            long userId = asLong(claims.get("uid"));
            long tokenVer = asLong(claims.get("ver"));
            String sub = claims.get("sub") != null ? String.valueOf(claims.get("sub")) : "";
            if (userId <= 0 || tokenVer <= 0) return Optional.empty();

            // Verify live DB session exists and is not revoked
            Optional<UserSession> dbSessionOpt = sessionRepo.findById(jti);
            if (dbSessionOpt.isEmpty()) {
                return Optional.empty();
            }
            UserSession dbSession = dbSessionOpt.get();
            LocalDateTime nowUtc = LocalDateTime.ofInstant(Instant.ofEpochSecond(now), ZoneOffset.UTC);
            if (dbSession.isRevoked() || !dbSession.getUserId().equals(userId) || dbSession.getExpiresAt().isBefore(nowUtc)) {
                return Optional.empty();
            }

            Optional<AdminUser> userOpt = users.findById(userId).filter(AdminUser::isActive);
            if (userOpt.isEmpty()) return Optional.empty();
            AdminUser u = userOpt.get();

            // Immediately reject old active sessions if username/password changed or account deactivated
            if (tokenVer != u.getTokenVersion() || !sub.equalsIgnoreCase(u.getUsername())) {
                sessionRepo.revokeByJti(jti, "TOKEN_VERSION_OR_USERNAME_CHANGED");
                return Optional.empty();
            }

            // Anti-token-copy / replay protection when HTTP request context is present
            if (req != null) {
                String claimUa = claims.get("uah") != null ? String.valueOf(claims.get("uah")) : "";
                String claimIp = claims.get("iph") != null ? String.valueOf(claims.get("iph")) : "";
                String reqUa = hashUserAgent(req);
                String reqIpRaw = resolveClientIp(req);
                String reqIpHash = hashIpSubnet(reqIpRaw);

                if (props.isBindTokenUa() && !claimUa.isEmpty() && !constantTimeEquals(claimUa, reqUa)) {
                    blockReplayAttempt(u, jti, reqIpRaw, "User-Agent mismatch (possible copied/stolen token replay)");
                    return Optional.empty();
                }
                if (props.isBindTokenUa() && !constantTimeEquals(dbSession.getUaHash(), reqUa)) {
                    blockReplayAttempt(u, jti, reqIpRaw, "DB session User-Agent mismatch (possible token replay)");
                    return Optional.empty();
                }
                if (props.isBindTokenIp() && !claimIp.isEmpty() && !constantTimeEquals(claimIp, reqIpHash)) {
                    blockReplayAttempt(u, jti, reqIpRaw, "Network/IP subnet mismatch (token used from different network)");
                    return Optional.empty();
                }

                // Throttle last_seen_at writes (configured via app.security.session-touch-interval-seconds)
                LocalDateTime localNow = LocalDateTime.now();
                int touchSec = props.getSecurity().getSessionTouchIntervalSeconds();
                if (dbSession.getLastSeenAt() == null || dbSession.getLastSeenAt().plusSeconds(touchSec).isBefore(localNow)) {
                    dbSession.setLastSeenAt(localNow);
                    dbSession.setLastIp(reqIpRaw);
                    sessionRepo.save(dbSession);
                }
            }

            return Optional.of(new AdminSession(
                    u.getId(),
                    u.getUsername(),
                    u.getFullName(),
                    u.getRole(),
                    jti,
                    Instant.ofEpochSecond(exp)));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    private void blockReplayAttempt(AdminUser u, String jti, String ip, String reason) {
        try {
            sessionRepo.revokeByJti(jti, "SECURITY_REPLAY: " + reason);
            revokedJtis.put(jti, Instant.now().plusSeconds(3600).getEpochSecond());
            AdminSession sysActor = new AdminSession(u.getId(), u.getUsername(), u.getFullName(), u.getRole(), jti, Instant.now());
            audit.log(sysActor, "TOKEN_REPLAY_BLOCKED", "SECURITY", u.getId(),
                    "Blocked & revoked session " + jti.substring(0, Math.min(8, jti.length()))
                            + " from IP " + ip + " — " + reason);
            staffNotifications.notifyUser(
                    u.getId(), "SECURITY", "ERROR",
                    "Suspicious token use blocked",
                    "A request using your token was blocked from IP " + ip + " (" + reason + "). That session has been revoked.",
                    "SECURITY", u.getId());
            staffNotifications.notifyRoles(
                    Set.of("SUPER_ADMIN"), "SECURITY", "ERROR",
                    "Token replay attack blocked",
                    "Session for " + u.getUsername() + " blocked from IP " + ip + " (" + reason + ").",
                    "SECURITY", u.getId());
        } catch (Exception ignored) {}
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
            if (!jti.isEmpty()) {
                sessionRepo.revokeByJti(jti, "USER_LOGOUT");
                if (exp > now) revokedJtis.put(jti, exp);
            }
        } catch (Exception ignored) {
        }
    }

    public void revokeByUserId(Long userId) {
        revokeByUserId(userId, "USER_SESSIONS_REVOKED");
    }

    public void revokeByUserId(Long userId, String reason) {
        if (userId == null) return;
        sessionRepo.revokeAllForUser(userId, reason);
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

    private static boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null) return false;
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }

    private static long asLong(Object val) {
        if (val instanceof Number n) return n.longValue();
        if (val == null) return 0L;
        try { return Long.parseLong(String.valueOf(val)); } catch (Exception e) { return 0L; }
    }

    public static String hashUserAgent(HttpServletRequest req) {
        String ua = req.getHeader("User-Agent");
        String norm = (ua == null ? "" : ua.trim().toLowerCase());
        return sha256Hex(norm);
    }

    public static String resolveClientIp(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        String realIp = req.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) return realIp.trim();
        return req.getRemoteAddr() != null ? req.getRemoteAddr() : "unknown";
    }

    public static String hashIpSubnet(String ip) {
        if (ip == null || ip.isBlank()) return sha256Hex("unknown");
        String s = ip.trim();
        // Loopback normalization (IPv4 127.0.0.1 vs IPv6 ::1 on localhost dev)
        if ("0:0:0:0:0:0:0:1".equals(s) || "::1".equals(s) || "127.0.0.1".equals(s)) {
            return sha256Hex("loopback");
        }
        // IPv4 /24 subnet (e.g. 103.21.45.x -> 103.21.45)
        String[] v4 = s.split("\\.");
        if (v4.length == 4) {
            return sha256Hex(v4[0] + "." + v4[1] + "." + v4[2]);
        }
        // IPv6 /48 prefix
        String[] v6 = s.split(":");
        if (v6.length >= 3) {
            return sha256Hex(v6[0] + ":" + v6[1] + ":" + v6[2]);
        }
        return sha256Hex(s);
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
