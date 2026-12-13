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
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String v) { this.createdBy = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { this.updatedAt = v; }
}
