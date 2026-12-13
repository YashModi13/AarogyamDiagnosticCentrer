package com.aarogyam.model;

import jakarta.persistence.*;

@Entity
@Table(name = "trust_metric", schema = "cms")
public class TrustMetric {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "section_group") private String sectionGroup;
    @Column(name = "metric_value") private String metricValue;
    @Column(name = "metric_title") private String metricTitle;
    private String description;
    private String icon;
    @Column(name = "display_order") private int displayOrder;
    @Column(name = "is_active") private boolean active = true;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getSectionGroup() { return sectionGroup; }
    public void setSectionGroup(String sectionGroup) { this.sectionGroup = sectionGroup; }
    public String getMetricValue() { return metricValue; }
    public void setMetricValue(String metricValue) { this.metricValue = metricValue; }
    public String getMetricTitle() { return metricTitle; }
    public void setMetricTitle(String metricTitle) { this.metricTitle = metricTitle; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
