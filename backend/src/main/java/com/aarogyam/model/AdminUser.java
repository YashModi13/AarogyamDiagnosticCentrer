package com.aarogyam.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "admin_user", schema = "admin")
public class AdminUser {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String username;
    @Column(name = "full_name") private String fullName;
    private String phone;
    private String role = "ADMIN";
    @JsonIgnore
    @Column(name = "password_hash") private String passwordHash;
    @Column(name = "is_active") private boolean active = true;
    @JsonIgnore
    @Column(name = "token_version", nullable = false) private long tokenVersion = 1L;
    @Column(name = "preferred_theme", nullable = false) private String preferredTheme = "midnight-indigo";
    @Column(name = "avatar_color", nullable = false) private String avatarColor = "#4E47B5";
    @Column(name = "job_title") private String jobTitle;
    private String bio;
    @Column(name = "last_login_at") private LocalDateTime lastLoginAt;
    @JsonIgnore
    @Column(name = "failed_login_attempts", nullable = false) private int failedLoginAttempts = 0;
    @JsonIgnore
    @Column(name = "locked_until") private LocalDateTime lockedUntil;
    @Column(name = "two_factor_enabled", nullable = false) private boolean twoFactorEnabled = true;
    @Column(name = "created_by") private String createdBy;
    @Column(name = "created_at") private LocalDateTime createdAt = LocalDateTime.now();
    @Column(name = "updated_at") private LocalDateTime updatedAt;

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public void setUsername(String v) { this.username = v; }
    public String getFullName() { return fullName; }
    public void setFullName(String v) { this.fullName = v; }
    public String getPhone() { return phone; }
    public void setPhone(String v) { this.phone = v; }
    public String getRole() { return role; }
    public void setRole(String v) { this.role = v; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String v) { this.passwordHash = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean v) { this.active = v; }
    public long getTokenVersion() { return tokenVersion; }
    public void setTokenVersion(long v) { this.tokenVersion = v; }
    public void bumpTokenVersion() { this.tokenVersion = this.tokenVersion + 1L; }
    public String getPreferredTheme() { return preferredTheme; }
    public void setPreferredTheme(String v) { this.preferredTheme = v; }
    public String getAvatarColor() { return avatarColor; }
    public void setAvatarColor(String v) { this.avatarColor = v; }
    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String v) { this.jobTitle = v; }
    public String getBio() { return bio; }
    public void setBio(String v) { this.bio = v; }
    public LocalDateTime getLastLoginAt() { return lastLoginAt; }
    public void setLastLoginAt(LocalDateTime v) { this.lastLoginAt = v; }
    public int getFailedLoginAttempts() { return failedLoginAttempts; }
    public void setFailedLoginAttempts(int v) { this.failedLoginAttempts = v; }
    public LocalDateTime getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(LocalDateTime v) { this.lockedUntil = v; }
    public boolean isTwoFactorEnabled() { return twoFactorEnabled; }
    public void setTwoFactorEnabled(boolean v) { this.twoFactorEnabled = v; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String v) { this.createdBy = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { this.updatedAt = v; }
}
