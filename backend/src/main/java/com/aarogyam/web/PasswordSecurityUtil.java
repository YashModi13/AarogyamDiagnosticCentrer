package com.aarogyam.web;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/**
 * Salted PBKDF2WithHmacSHA256 password hashing with constant-time verification
 * and automatic legacy SHA-256 verification/upgrade support.
 */
public final class PasswordSecurityUtil {
    private static final String PREFIX = "pbkdf2$";
    private static final int ITERATIONS = 120_000;
    private static final int KEY_BITS = 256;
    private static final int SALT_BYTES = 16;
    private static final SecureRandom RNG = new SecureRandom();

    private PasswordSecurityUtil() {}

    public static String hashPassword(String rawPassword) {
        if (rawPassword == null || rawPassword.isEmpty()) {
            throw new IllegalArgumentException("Password cannot be blank.");
        }
        byte[] salt = new byte[SALT_BYTES];
        RNG.nextBytes(salt);
        byte[] hash = pbkdf2(rawPassword.toCharArray(), salt, ITERATIONS, KEY_BITS);
        return PREFIX + ITERATIONS + "$"
                + Base64.getEncoder().encodeToString(salt) + "$"
                + Base64.getEncoder().encodeToString(hash);
    }

    public static boolean isLegacyHash(String storedHash) {
        return storedHash != null && !storedHash.startsWith(PREFIX);
    }

    public static boolean verifyPassword(String rawPassword, String storedHash) {
        if (rawPassword == null || storedHash == null || storedHash.isBlank()) {
            return false;
        }
        if (storedHash.startsWith(PREFIX)) {
            String[] parts = storedHash.split("\\$");
            if (parts.length != 4) return false;
            try {
                int iters = Integer.parseInt(parts[1]);
                byte[] salt = Base64.getDecoder().decode(parts[2]);
                byte[] expected = Base64.getDecoder().decode(parts[3]);
                byte[] actual = pbkdf2(rawPassword.toCharArray(), salt, iters, expected.length * 8);
                return MessageDigest.isEqual(expected, actual);
            } catch (Exception ex) {
                return false;
            }
        }
        // Backward-compatible legacy SHA-256 check using constant-time comparison
        String candidateHex = AdminSessionService.sha256Hex(rawPassword);
        return MessageDigest.isEqual(
                storedHash.toLowerCase().getBytes(StandardCharsets.UTF_8),
                candidateHex.toLowerCase().getBytes(StandardCharsets.UTF_8));
    }

    public static String validateStrength(String password) {
        if (password == null || password.length() < 8) {
            return "Password must be at least 8 characters long.";
        }
        if (password.length() > 128) {
            return "Password must be 128 characters or fewer.";
        }
        boolean hasUpper = password.chars().anyMatch(Character::isUpperCase);
        boolean hasLower = password.chars().anyMatch(Character::isLowerCase);
        boolean hasDigit = password.chars().anyMatch(Character::isDigit);
        if (!hasUpper || !hasLower || !hasDigit) {
            return "Password must include uppercase, lowercase, and at least one number.";
        }
        return null;
    }

    private static byte[] pbkdf2(char[] password, byte[] salt, int iterations, int keyBits) {
        try {
            PBEKeySpec spec = new PBEKeySpec(password, salt, iterations, keyBits);
            SecretKeyFactory skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
            return skf.generateSecret(spec).getEncoded();
        } catch (Exception ex) {
            throw new IllegalStateException("PBKDF2 password hashing unavailable", ex);
        }
    }
}
