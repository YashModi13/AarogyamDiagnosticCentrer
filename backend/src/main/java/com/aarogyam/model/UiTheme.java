package com.aarogyam.model;

import jakarta.persistence.*;

@Entity
@Table(name = "ui_theme", schema = "admin")
public class UiTheme {
    @Id
    @Column(name = "theme_code", length = 40)
    private String themeCode;
    @Column(name = "theme_name", nullable = false, length = 80)
    private String themeName;
    private String description;
    private String mode = "LIGHT";
    @Column(name = "sidebar_bg") private String sidebarBg;
    @Column(name = "sidebar_text") private String sidebarText;
    @Column(name = "sidebar_muted") private String sidebarMuted;
    @Column(name = "sidebar_active_bg") private String sidebarActiveBg;
    @Column(name = "sidebar_active_text") private String sidebarActiveText;
    @Column(name = "primary_color") private String primaryColor;
    @Column(name = "primary_mid_color") private String primaryMidColor;
    @Column(name = "accent_color") private String accentColor;
    @Column(name = "accent_hover_color") private String accentHoverColor;
    @Column(name = "bg_color") private String bgColor;
    @Column(name = "surface_color") private String surfaceColor;
    @Column(name = "topbar_bg") private String topbarBg;
    @Column(name = "border_color") private String borderColor;
    @Column(name = "text_color") private String textColor;
    @Column(name = "muted_color") private String mutedColor;
    @Column(name = "table_head_bg") private String tableHeadBg;
    @Column(name = "table_hover_bg") private String tableHoverBg;
    @Column(name = "input_bg") private String inputBg;
    @Column(name = "display_order") private int displayOrder;
    @Column(name = "is_active") private boolean active = true;

    public String getThemeCode() { return themeCode; }
    public String getThemeName() { return themeName; }
    public String getDescription() { return description; }
    public String getMode() { return mode; }
    public String getSidebarBg() { return sidebarBg; }
    public String getSidebarText() { return sidebarText; }
    public String getSidebarMuted() { return sidebarMuted; }
    public String getSidebarActiveBg() { return sidebarActiveBg; }
    public String getSidebarActiveText() { return sidebarActiveText; }
    public String getPrimaryColor() { return primaryColor; }
    public String getPrimaryMidColor() { return primaryMidColor; }
    public String getAccentColor() { return accentColor; }
    public String getAccentHoverColor() { return accentHoverColor; }
    public String getBgColor() { return bgColor; }
    public String getSurfaceColor() { return surfaceColor; }
    public String getTopbarBg() { return topbarBg; }
    public String getBorderColor() { return borderColor; }
    public String getTextColor() { return textColor; }
    public String getMutedColor() { return mutedColor; }
    public String getTableHeadBg() { return tableHeadBg; }
    public String getTableHoverBg() { return tableHoverBg; }
    public String getInputBg() { return inputBg; }
    public int getDisplayOrder() { return displayOrder; }
    public boolean isActive() { return active; }
}
