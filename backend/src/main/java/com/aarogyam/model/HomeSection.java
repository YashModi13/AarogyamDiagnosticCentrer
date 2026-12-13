package com.aarogyam.model;

import jakarta.persistence.*;

@Entity
@Table(name = "home_section", schema = "cms")
public class HomeSection {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "section_key") private String sectionKey;
    private String title;
    private String subtitle;
    @Column(name = "cta_label") private String ctaLabel;
    @Column(name = "cta_route") private String ctaRoute;
    @Column(name = "cta_query") private String ctaQuery;
    @Column(name = "theme_variant") private String themeVariant;
    @Column(name = "display_order") private int displayOrder;
    @Column(name = "is_active") private boolean active = true;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getSectionKey() { return sectionKey; }
    public void setSectionKey(String sectionKey) { this.sectionKey = sectionKey; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSubtitle() { return subtitle; }
    public void setSubtitle(String subtitle) { this.subtitle = subtitle; }
    public String getCtaLabel() { return ctaLabel; }
    public void setCtaLabel(String ctaLabel) { this.ctaLabel = ctaLabel; }
    public String getCtaRoute() { return ctaRoute; }
    public void setCtaRoute(String ctaRoute) { this.ctaRoute = ctaRoute; }
    public String getCtaQuery() { return ctaQuery; }
    public void setCtaQuery(String ctaQuery) { this.ctaQuery = ctaQuery; }
    public String getThemeVariant() { return themeVariant; }
    public void setThemeVariant(String themeVariant) { this.themeVariant = themeVariant; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
