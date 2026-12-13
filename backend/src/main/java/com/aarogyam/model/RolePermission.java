package com.aarogyam.model;

import jakarta.persistence.*;
import java.util.Arrays;
import java.util.List;

@Entity
@Table(name = "role_permission", schema = "admin")
public class RolePermission {
    @Id
    @Column(name = "role_code")
    private String roleCode;
    @Column(name = "role_title")
    private String roleTitle;
    @Column(name = "work_scope")
    private String workScope;
    @Column(name = "allowed_pages")
    private String allowedPages;
    @Column(name = "allowed_actions")
    private String allowedActions;
    @Column(name = "is_active")
    private boolean active = true;

    public String getRoleCode() { return roleCode; }
    public void setRoleCode(String v) { this.roleCode = v; }
    public String getRoleTitle() { return roleTitle; }
    public void setRoleTitle(String v) { this.roleTitle = v; }
    public String getWorkScope() { return workScope; }
    public void setWorkScope(String v) { this.workScope = v; }
    public String getAllowedPages() { return allowedPages; }
    public void setAllowedPages(String v) { this.allowedPages = v; }
    public String getAllowedActions() { return allowedActions; }
    public void setAllowedActions(String v) { this.allowedActions = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean v) { this.active = v; }

    public List<String> pageList() { return splitCsv(allowedPages); }
    public List<String> actionList() { return splitCsv(allowedActions); }

    private static List<String> splitCsv(String csv) {
        if (csv == null || csv.isBlank()) return List.of();
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}
