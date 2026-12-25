package com.aarogyam.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_session", schema = "admin")
public class UserSession {
    @Id
    @Column(length = 64)
    private String jti;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 120)
    private String username;

    @Column(nullable = false, length = 40)
    private String role;

    @Column(name = "ua_hash", nullable = false, length = 64)
    private String uaHash;

    @Column(name = "ip_subnet_hash", length = 64)
    private String ipSubnetHash;

    @Column(name = "last_ip", length = 64)
    private String lastIp;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "last_seen_at", nullable = false)
    private LocalDateTime lastSeenAt = LocalDateTime.now();

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "is_revoked", nullable = false)
    private boolean revoked = false;

    @Column(name = "revoke_reason", length = 200)
    private String revokeReason;

    public String getJti() { return jti; }
    public void setJti(String v) { this.jti = v; }
    public Long getUserId() { return userId; }
    public void setUserId(Long v) { this.userId = v; }
    public String getUsername() { return username; }
    public void setUsername(String v) { this.username = v; }
    public String getRole() { return role; }
    public void setRole(String v) { this.role = v; }
    public String getUaHash() { return uaHash; }
    public void setUaHash(String v) { this.uaHash = v; }
    public String getIpSubnetHash() { return ipSubnetHash; }
    public void setIpSubnetHash(String v) { this.ipSubnetHash = v; }
    public String getLastIp() { return lastIp; }
    public void setLastIp(String v) { this.lastIp = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getLastSeenAt() { return lastSeenAt; }
    public void setLastSeenAt(LocalDateTime v) { this.lastSeenAt = v; }
    public LocalDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(LocalDateTime v) { this.expiresAt = v; }
    public boolean isRevoked() { return revoked; }
    public void setRevoked(boolean v) { this.revoked = v; }
    public String getRevokeReason() { return revokeReason; }
    public void setRevokeReason(String v) { this.revokeReason = v; }
}
