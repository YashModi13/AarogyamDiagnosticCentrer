package com.aarogyam.model;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "health_package", schema = "catalog")
public class HealthPackage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;
    private String category;
    private String description;
    @Column(name = "parameters_count") private int parametersCount;
    private BigDecimal price;
    private BigDecimal mrp;
    private String includes;
    @Column(name = "fasting_required") private boolean fastingRequired;
    @Column(name = "report_time") private String reportTime;
    private boolean popular;
    @Column(name = "ideal_for") private String idealFor;
    @Column(name = "offer_badge") private String offerBadge;
    @Column(name = "display_order") private int displayOrder;
    @Column(name = "is_active") private boolean active = true;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public int getParametersCount() { return parametersCount; }
    public void setParametersCount(int parametersCount) { this.parametersCount = parametersCount; }
    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }
    public BigDecimal getMrp() { return mrp; }
    public void setMrp(BigDecimal mrp) { this.mrp = mrp; }
    public String getIncludes() { return includes; }
    public void setIncludes(String includes) { this.includes = includes; }
    public boolean isFastingRequired() { return fastingRequired; }
    public void setFastingRequired(boolean fastingRequired) { this.fastingRequired = fastingRequired; }
    public String getReportTime() { return reportTime; }
    public void setReportTime(String reportTime) { this.reportTime = reportTime; }
    public boolean isPopular() { return popular; }
    public void setPopular(boolean popular) { this.popular = popular; }
    public String getIdealFor() { return idealFor; }
    public void setIdealFor(String idealFor) { this.idealFor = idealFor; }
    public String getOfferBadge() { return offerBadge; }
    public void setOfferBadge(String offerBadge) { this.offerBadge = offerBadge; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
