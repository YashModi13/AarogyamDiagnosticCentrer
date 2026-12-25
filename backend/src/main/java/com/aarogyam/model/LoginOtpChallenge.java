package com.aarogyam.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "login_otp_challenge", schema = "admin")
public class LoginOtpChallenge {
    @Id
    @Column(name = "challenge_id", length = 64)
    private String challengeId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 120)
    private String email;

    @Column(nullable = false, length = 20)
    private String channel = "EMAIL";

    @Column(name = "otp_hash", nullable = false, length = 128)
    private String otpHash;

    @Column(name = "ua_hash", nullable = false, length = 64)
    private String uaHash;

    @Column(name = "ip_subnet_hash", length = 64)
    private String ipSubnetHash;

    @Column(nullable = false)
    private int attempts = 0;

    @Column(name = "max_attempts", nullable = false)
    private int maxAttempts = 5;

    @Column(name = "resend_count", nullable = false)
    private int resendCount = 0;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(nullable = false)
    private boolean consumed = false;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public String getChallengeId() { return challengeId; }
    public void setChallengeId(String v) { this.challengeId = v; }
    public Long getUserId() { return userId; }
    public void setUserId(Long v) { this.userId = v; }
    public String getEmail() { return email; }
    public void setEmail(String v) { this.email = v; }
    public String getChannel() { return channel; }
    public void setChannel(String v) { this.channel = v; }
    public String getOtpHash() { return otpHash; }
    public void setOtpHash(String v) { this.otpHash = v; }
    public String getUaHash() { return uaHash; }
    public void setUaHash(String v) { this.uaHash = v; }
    public String getIpSubnetHash() { return ipSubnetHash; }
    public void setIpSubnetHash(String v) { this.ipSubnetHash = v; }
    public int getAttempts() { return attempts; }
    public void setAttempts(int v) { this.attempts = v; }
    public int getMaxAttempts() { return maxAttempts; }
    public void setMaxAttempts(int v) { this.maxAttempts = v; }
    public int getResendCount() { return resendCount; }
    public void setResendCount(int v) { this.resendCount = v; }
    public LocalDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(LocalDateTime v) { this.expiresAt = v; }
    public boolean isConsumed() { return consumed; }
    public void setConsumed(boolean v) { this.consumed = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime v) { this.createdAt = v; }
}
