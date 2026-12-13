package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

@Service
public class AdminSessionService {
    public record AdminSession(Long userId, String username, String fullName, String role, Instant expiresAt) {}

    private final Map<String, AdminSession> sessions = new ConcurrentHashMap<>();
    private final AppProperties props;

    public AdminSessionService(AppProperties props) {
        this.props = props;
    }

    public String createSession(AdminUser user) {
        String token = UUID.randomUUID().toString();
        long ttl = props.getSessionTtlSeconds() > 0 ? props.getSessionTtlSeconds() : 43200L;
        sessions.put(token, new AdminSession(
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                user.getRole(),
                Instant.now().plusSeconds(ttl)));
        return token;
    }

    public Optional<AdminSession> validate(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        AdminSession s = sessions.get(token);
        if (s == null) return Optional.empty();
        if (s.expiresAt().isBefore(Instant.now())) {
            sessions.remove(token);
            return Optional.empty();
        }
        return Optional.of(s);
    }

    public void revoke(String token) {
        if (token != null) sessions.remove(token);
    }

    public void revokeByUserId(Long userId) {
        sessions.entrySet().removeIf(e -> e.getValue().userId().equals(userId));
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
