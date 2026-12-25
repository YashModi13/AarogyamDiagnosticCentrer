package com.aarogyam.web;

import com.aarogyam.model.AdminUser;
import com.aarogyam.model.LoginOtpChallenge;
import com.aarogyam.repo.AdminUserRepository;
import com.aarogyam.repo.LoginOtpChallengeRepository;
import com.aarogyam.repo.RolePermissionRepository;
import com.aarogyam.repo.UiThemeRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/auth")
public class AdminAuthController {
    private static final SecureRandom OTP_RNG = new SecureRandom();

    public record LoginRequest(@NotBlank String username, @NotBlank String password, String channel) {}
    public record VerifyOtpRequest(@NotBlank String challengeId, @NotBlank String otp) {}
    public record ResendOtpRequest(@NotBlank String challengeId, String channel) {}
    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank String newPassword) {}

    private final AdminUserRepository users;
    private final LoginOtpChallengeRepository otpRepo;
    private final RolePermissionRepository rolePermissions;
    private final UiThemeRepository themes;
    private final AdminSessionService sessions;
    private final StaffNotificationService staffNotifications;
    private final EmailNotificationService emailService;
    private final BusinessAutoSenderService autoSender;
    private final AuditLogService audit;
    private final AppProperties props;

    public AdminAuthController(
            AdminUserRepository users,
            LoginOtpChallengeRepository otpRepo,
            RolePermissionRepository rolePermissions,
            UiThemeRepository themes,
            AdminSessionService sessions,
            StaffNotificationService staffNotifications,
            EmailNotificationService emailService,
            BusinessAutoSenderService autoSender,
            AuditLogService audit,
            AppProperties props) {
        this.users = users;
        this.otpRepo = otpRepo;
        this.rolePermissions = rolePermissions;
        this.themes = themes;
        this.sessions = sessions;
        this.staffNotifications = staffNotifications;
        this.emailService = emailService;
        this.autoSender = autoSender;
        this.audit = audit;
        this.props = props;
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@Valid @RequestBody LoginRequest req, HttpServletRequest httpReq) {
        String cleanUser = cleanText(req.username());
        String rawPass = req.password() != null ? req.password() : "";
        String cleanPass = cleanText(rawPass);

        var userOpt = users.findByUsernameIgnoreCaseAndActiveTrue(cleanUser);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid credentials or account has been deactivated."));
        }

        AdminUser u = userOpt.get();
        LocalDateTime now = LocalDateTime.now();
        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(now)) {
            return ResponseEntity.status(HttpStatus.LOCKED)
                    .body(Map.of("message", "Account temporarily locked due to repeated failed logins. Please try again later."));
        }

        boolean valid = PasswordSecurityUtil.verifyPassword(rawPass, u.getPasswordHash())
                || (!cleanPass.isEmpty() && PasswordSecurityUtil.verifyPassword(cleanPass, u.getPasswordHash()));

        if (!valid) {
            int maxAttempts = props.getSecurity().getMaxFailedLoginAttempts();
            int lockMins = props.getSecurity().getLockoutMinutes();
            int attempts = u.getFailedLoginAttempts() + 1;
            u.setFailedLoginAttempts(attempts);
            if (attempts >= maxAttempts) {
                u.setLockedUntil(now.plusMinutes(lockMins));
                staffNotifications.notifyUser(
                        u.getId(), "SECURITY", "WARNING",
                        "Account temporarily locked",
                        "Your account was locked for " + lockMins + " minutes after " + maxAttempts + " failed sign-in attempts.",
                        "AUTH", u.getId());
            }
            users.save(u);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid credentials or account has been deactivated."));
        }

        // Auto-upgrade legacy unsalted SHA-256 hash to salted PBKDF2 on successful sign-in
        if (PasswordSecurityUtil.isLegacyHash(u.getPasswordHash())) {
            String effectivePass = PasswordSecurityUtil.verifyPassword(rawPass, u.getPasswordHash()) ? rawPass : cleanPass;
            u.setPasswordHash(PasswordSecurityUtil.hashPassword(effectivePass));
        }
        u.setFailedLoginAttempts(0);
        u.setLockedUntil(null);
        users.save(u);

        // Two-Factor Auth gate (controlled by BOTH global app.two-factor.enabled AND per-user twoFactorEnabled)
        AppProperties.TwoFactor tf = props.getTwoFactor();
        if (tf.isEnabled() && u.isTwoFactorEnabled()) {
            String channel = chooseInitialChannel(req.channel(), u);
            otpRepo.consumeAllForUser(u.getId());
            String challengeId = UUID.randomUUID().toString();
            String otp = generateOtp(tf.getOtpLength());
            int expireMins = Math.max(1, tf.getOtpExpireMinutes());

            LoginOtpChallenge ch = new LoginOtpChallenge();
            ch.setChallengeId(challengeId);
            ch.setUserId(u.getId());
            ch.setEmail(u.getUsername());
            ch.setChannel(channel);
            ch.setOtpHash(hashOtp(challengeId, otp));
            ch.setUaHash(AdminSessionService.hashUserAgent(httpReq));
            ch.setIpSubnetHash(AdminSessionService.hashIpSubnet(AdminSessionService.resolveClientIp(httpReq)));
            ch.setAttempts(0);
            ch.setMaxAttempts(Math.max(1, tf.getMaxAttempts()));
            ch.setResendCount(0);
            ch.setExpiresAt(now.plusMinutes(expireMins));
            ch.setConsumed(false);
            otpRepo.save(ch);

            try {
                dispatchOtp(channel, u, otp, expireMins);
            } catch (IllegalStateException ex) {
                ch.setConsumed(true);
                otpRepo.save(ch);
                return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                        .body(Map.of("message", ex.getMessage()));
            }

            String target = maskedTargetFor(channel, u);
            Map<String, Object> pending = new LinkedHashMap<>();
            pending.put("requiresOtp", true);
            pending.put("challengeId", challengeId);
            pending.put("channel", channel);
            pending.put("maskedEmail", maskEmail(u.getUsername()));
            pending.put("maskedPhone", maskPhone(u.getPhone()));
            pending.put("maskedTarget", target);
            pending.put("availableChannels", buildAvailableChannels(u));
            pending.put("otpLength", tf.getOtpLength());
            pending.put("expiresInSeconds", expireMins * 60);
            pending.put("resendCooldownSeconds", tf.getResendCooldownSeconds());
            pending.put("message", "OTP sent via " + channelLabel(channel) + " to " + target);
            return ResponseEntity.ok(pending);
        }

        return issueAuthenticatedSession(u, httpReq, "LOGIN");
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<Map<String, Object>> verifyOtp(@Valid @RequestBody VerifyOtpRequest req, HttpServletRequest httpReq) {
        String challengeId = cleanText(req.challengeId());
        String otp = cleanText(req.otp()).replaceAll("\\s+", "");

        var opt = otpRepo.findById(challengeId);
        if (opt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid or expired OTP session. Please sign in again."));
        }
        LoginOtpChallenge ch = opt.get();
        LocalDateTime now = LocalDateTime.now();

        if (ch.isConsumed() || ch.getExpiresAt().isBefore(now)) {
            ch.setConsumed(true);
            otpRepo.save(ch);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "OTP has expired. Please sign in again or request a new OTP."));
        }

        // Bind OTP verification to the same browser User-Agent and network subnet
        String reqUa = AdminSessionService.hashUserAgent(httpReq);
        String reqIpHash = AdminSessionService.hashIpSubnet(AdminSessionService.resolveClientIp(httpReq));
        if ((props.isBindTokenUa() && !constantTimeEq(ch.getUaHash(), reqUa))
                || (props.isBindTokenIp() && ch.getIpSubnetHash() != null && !constantTimeEq(ch.getIpSubnetHash(), reqIpHash))) {
            ch.setConsumed(true);
            otpRepo.save(ch);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "OTP verification blocked due to device/network mismatch. Please sign in again."));
        }

        String candidateHash = hashOtp(challengeId, otp);
        if (!constantTimeEq(ch.getOtpHash(), candidateHash)) {
            int nextAttempts = ch.getAttempts() + 1;
            ch.setAttempts(nextAttempts);
            if (nextAttempts >= ch.getMaxAttempts()) {
                ch.setConsumed(true);
                otpRepo.save(ch);
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("message", "Too many invalid OTP attempts. Please sign in again."));
            }
            otpRepo.save(ch);
            int left = ch.getMaxAttempts() - nextAttempts;
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid OTP code. " + left + " attempt(s) remaining."));
        }

        var userOpt = users.findById(ch.getUserId()).filter(AdminUser::isActive);
        if (userOpt.isEmpty()) {
            ch.setConsumed(true);
            otpRepo.save(ch);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Account is no longer active."));
        }

        ch.setConsumed(true);
        otpRepo.save(ch);
        return issueAuthenticatedSession(userOpt.get(), httpReq, "LOGIN_2FA_VERIFIED_" + ch.getChannel());
    }

    @PostMapping("/resend-otp")
    public ResponseEntity<Map<String, Object>> resendOtp(@Valid @RequestBody ResendOtpRequest req, HttpServletRequest httpReq) {
        String challengeId = cleanText(req.challengeId());
        var opt = otpRepo.findById(challengeId);
        if (opt.isEmpty() || opt.get().isConsumed()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "OTP session expired. Please sign in again."));
        }
        LoginOtpChallenge ch = opt.get();
        String reqUa = AdminSessionService.hashUserAgent(httpReq);
        if (props.isBindTokenUa() && !constantTimeEq(ch.getUaHash(), reqUa)) {
            ch.setConsumed(true);
            otpRepo.save(ch);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Device mismatch. Please sign in again."));
        }

        AppProperties.TwoFactor tf = props.getTwoFactor();
        if (ch.getResendCount() >= tf.getMaxResends()) {
            ch.setConsumed(true);
            otpRepo.save(ch);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Maximum OTP resend limit reached. Please sign in again."));
        }

        var userOpt = users.findById(ch.getUserId()).filter(AdminUser::isActive);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Account inactive."));
        }
        AdminUser u = userOpt.get();
        String channel = req.channel() != null && !req.channel().isBlank()
                ? normalizeChannel(req.channel())
                : normalizeChannel(ch.getChannel());

        if (!isChannelAvailableFor(channel, u)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", channelLabel(channel) + " OTP is not configured yet. Please select another channel."));
        }

        LocalDateTime now = LocalDateTime.now();
        String newOtp = generateOtp(tf.getOtpLength());
        int expireMins = Math.max(1, tf.getOtpExpireMinutes());
        ch.setChannel(channel);
        ch.setOtpHash(hashOtp(challengeId, newOtp));
        ch.setAttempts(0);
        ch.setResendCount(ch.getResendCount() + 1);
        ch.setExpiresAt(now.plusMinutes(expireMins));
        otpRepo.save(ch);

        try {
            dispatchOtp(channel, u, newOtp, expireMins);
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("message", ex.getMessage()));
        }

        String target = maskedTargetFor(channel, u);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("resent", true);
        body.put("channel", channel);
        body.put("maskedEmail", maskEmail(u.getUsername()));
        body.put("maskedPhone", maskPhone(u.getPhone()));
        body.put("maskedTarget", target);
        body.put("availableChannels", buildAvailableChannels(u));
        body.put("expiresInSeconds", expireMins * 60);
        body.put("resendCooldownSeconds", tf.getResendCooldownSeconds());
        body.put("message", "New OTP sent via " + channelLabel(channel) + " to " + target);
        return ResponseEntity.ok(body);
    }

    private String chooseInitialChannel(String requested, AdminUser u) {
        if (requested != null && !requested.isBlank()) {
            String norm = normalizeChannel(requested);
            if (isChannelAvailableFor(norm, u)) return norm;
        }
        if (isChannelAvailableFor("EMAIL", u)) return "EMAIL";
        if (isChannelAvailableFor("WHATSAPP", u)) return "WHATSAPP";
        if (isChannelAvailableFor("SMS", u)) return "SMS";
        return "EMAIL";
    }

    private void dispatchOtp(String channel, AdminUser u, String otp, int expireMins) {
        if ("SMS".equals(channel) || "WHATSAPP".equals(channel)) {
            autoSender.sendLoginOtpViaChannel(channel, u, otp, expireMins);
        } else {
            emailService.sendLoginOtpEmail(u.getUsername(), u.getFullName(), otp, expireMins);
        }
    }

    private boolean isChannelAvailableFor(String channel, AdminUser u) {
        return switch (channel) {
            case "SMS" -> autoSender.isSmsConfigured() && hasValidPhone(u.getPhone());
            case "WHATSAPP" -> autoSender.isWhatsappConfigured() && hasValidPhone(u.getPhone());
            default -> emailService.isEmailConfigured() && u.getUsername() != null && u.getUsername().contains("@");
        };
    }

    private List<Map<String, Object>> buildAvailableChannels(AdminUser u) {
        List<Map<String, Object>> out = new ArrayList<>();
        out.add(Map.of(
                "code", "EMAIL",
                "label", "Email",
                "configured", isChannelAvailableFor("EMAIL", u),
                "maskedTarget", maskEmail(u.getUsername())));
        out.add(Map.of(
                "code", "SMS",
                "label", "SMS",
                "configured", isChannelAvailableFor("SMS", u),
                "maskedTarget", maskPhone(u.getPhone())));
        out.add(Map.of(
                "code", "WHATSAPP",
                "label", "WhatsApp",
                "configured", isChannelAvailableFor("WHATSAPP", u),
                "maskedTarget", maskPhone(u.getPhone())));
        return out;
    }

    private static String normalizeChannel(String raw) {
        String c = raw != null ? raw.trim().toUpperCase() : "EMAIL";
        if ("SMS".equals(c) || "WHATSAPP".equals(c)) return c;
        return "EMAIL";
    }

    private static String channelLabel(String channel) {
        if ("WHATSAPP".equals(channel)) return "WhatsApp";
        if ("SMS".equals(channel)) return "SMS";
        return "Email";
    }

    private String maskedTargetFor(String channel, AdminUser u) {
        return "EMAIL".equals(channel) ? maskEmail(u.getUsername()) : maskPhone(u.getPhone());
    }

    private static boolean hasValidPhone(String phone) {
        String d = phone != null ? phone.replaceAll("\\D", "") : "";
        return d.length() >= 10;
    }

    private ResponseEntity<Map<String, Object>> issueAuthenticatedSession(AdminUser u, HttpServletRequest httpReq, String auditAction) {
        u.setLastLoginAt(LocalDateTime.now());
        users.save(u);

        String token = sessions.createSession(u, httpReq);
        var session = sessions.validate(token, httpReq).orElse(null);
        audit.log(session, auditAction, "AUTH", u.getId(), u.getFullName() + " signed in as " + u.getRole());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("userId", u.getId());
        body.put("token", token);
        body.put("tokenType", "Bearer");
        body.put("expiresInSeconds", props.effectiveSessionTtlSeconds());
        if (session != null) {
            body.put("expiresAt", session.expiresAt().toString());
        }
        attachUserProfile(body, u);
        attachPermissions(body, u.getRole());
        return ResponseEntity.ok(body);
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(HttpServletRequest request) {
        String token = AdminSessionService.extractToken(request);
        return sessions.validate(token, request)
                .map(s -> {
                    Map<String, Object> body = new LinkedHashMap<>();
                    body.put("userId", s.userId());
                    body.put("username", s.username());
                    body.put("fullName", s.fullName());
                    body.put("role", s.role());
                    body.put("expiresAt", s.expiresAt().toString());
                    users.findById(s.userId()).ifPresent(u -> attachUserProfile(body, u));
                    attachPermissions(body, s.role());
                    return ResponseEntity.ok(body);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("message", "JWT token missing or expired")));
    }

    private void attachUserProfile(Map<String, Object> body, AdminUser u) {
        body.put("username", u.getUsername());
        body.put("fullName", u.getFullName());
        body.put("role", u.getRole());
        body.put("phone", u.getPhone() != null ? u.getPhone() : "");
        body.put("jobTitle", u.getJobTitle() != null ? u.getJobTitle() : "");
        body.put("bio", u.getBio() != null ? u.getBio() : "");
        body.put("twoFactorEnabled", u.isTwoFactorEnabled());
        body.put("globalTwoFactorEnabled", props.getTwoFactor().isEnabled());
        String defaultTheme = props.getDefaults().getThemeCode();
        body.put("avatarColor", u.getAvatarColor() != null ? u.getAvatarColor() : props.getDefaults().getAvatarColor());
        String themeCode = u.getPreferredTheme() != null && !u.getPreferredTheme().isBlank()
                ? u.getPreferredTheme()
                : defaultTheme;
        body.put("preferredTheme", themeCode);
        if (u.getLastLoginAt() != null) {
            body.put("lastLoginAt", u.getLastLoginAt().toString());
        }
        themes.findByThemeCodeAndActiveTrue(themeCode)
                .or(() -> themes.findByThemeCodeAndActiveTrue(defaultTheme))
                .ifPresent(t -> body.put("activeTheme", t));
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
        sessions.validate(token, request).ifPresent(s -> audit.log(s, "LOGOUT", "AUTH", s.userId(), s.fullName() + " signed out"));
        sessions.revoke(token);
        return Map.of("loggedOut", true);
    }

    @PostMapping("/change-password")
    public ResponseEntity<Map<String, Object>> changePassword(
            HttpServletRequest request,
            @Valid @RequestBody ChangePasswordRequest req) {
        String token = AdminSessionService.extractToken(request);
        var sessionOpt = sessions.validate(token, request);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Unauthorized"));
        }
        AdminUser user = users.findById(sessionOpt.get().userId()).orElseThrow();
        if (!PasswordSecurityUtil.verifyPassword(req.currentPassword(), user.getPasswordHash())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Current password is incorrect."));
        }
        String cleanNew = cleanText(req.newPassword());
        String strengthErr = PasswordSecurityUtil.validateStrength(cleanNew);
        if (strengthErr != null) {
            return ResponseEntity.badRequest().body(Map.of("message", strengthErr));
        }
        if (PasswordSecurityUtil.verifyPassword(cleanNew, user.getPasswordHash())) {
            return ResponseEntity.badRequest().body(Map.of("message", "New password must be different from your current password."));
        }
        user.setPasswordHash(PasswordSecurityUtil.hashPassword(cleanNew));
        user.setUpdatedAt(LocalDateTime.now());
        users.save(user);
        sessions.revokeByUserId(user.getId(), "PASSWORD_CHANGED");
        AdminUser refreshed = users.findById(user.getId()).orElse(user);

        String newToken = sessions.createSession(refreshed, request);
        var newSession = sessions.validate(newToken, request).orElse(null);
        staffNotifications.notifyUser(
                user.getId(), "SECURITY", "SUCCESS",
                "Password changed successfully",
                "Your password was updated and all other active sessions have been signed out.",
                "PROFILE", user.getId());
        audit.log(sessionOpt.get(), "CHANGE_PASSWORD", "STAFF_USER", user.getId(), "Password updated (other sessions invalidated)");

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("updated", true);
        body.put("token", newToken);
        if (newSession != null) body.put("expiresAt", newSession.expiresAt().toString());
        return ResponseEntity.ok(body);
    }

    private static String generateOtp(int length) {
        int len = Math.max(4, Math.min(8, length));
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) {
            sb.append(OTP_RNG.nextInt(10));
        }
        return sb.toString();
    }

    private static String hashOtp(String challengeId, String otp) {
        return AdminSessionService.sha256Hex(challengeId + ":" + otp);
    }

    private static boolean constantTimeEq(String a, String b) {
        if (a == null || b == null) return false;
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }

    private static String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        int at = email.indexOf('@');
        String local = email.substring(0, at);
        String domain = email.substring(at);
        String shown = local.length() <= 2 ? local.substring(0, 1) : local.substring(0, 2);
        return shown + "***" + domain;
    }

    private String maskPhone(String phone) {
        String d = phone != null ? phone.replaceAll("\\D", "") : "";
        if (d.length() < 4) return "******";
        String last4 = d.substring(d.length() - 4);
        return "+" + props.getWhatsappCountryCode() + " ******" + last4;
    }

    static String cleanText(String s) {
        if (s == null) return "";
        return s.replaceAll("[\\u00A0\\u200B-\\u200D\\uFEFF]", " ").strip();
    }
}
