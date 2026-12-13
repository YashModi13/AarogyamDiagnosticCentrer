package com.aarogyam.model;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "lab_test", schema = "catalog")
public class LabTest {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String name;
    private String category;
    private String description;
    private BigDecimal price;
    @Column(name = "fasting_required") private boolean fastingRequired;
    @Column(name = "report_time") private String reportTime;
    @Column(name = "sample_type") private String sampleType;
    private boolean popular;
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
    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }
    public boolean isFastingRequired() { return fastingRequired; }
    public void setFastingRequired(boolean fastingRequired) { this.fastingRequired = fastingRequired; }
    public String getReportTime() { return reportTime; }
    public void setReportTime(String reportTime) { this.reportTime = reportTime; }
    public String getSampleType() { return sampleType; }
    public void setSampleType(String sampleType) { this.sampleType = sampleType; }
    public boolean isPopular() { return popular; }
    public void setPopular(boolean popular) { this.popular = popular; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
