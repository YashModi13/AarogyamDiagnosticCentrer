package com.aarogyam.model;

import jakarta.persistence.*;

@Entity
@Table(name = "catalog_category", schema = "catalog")
public class CatalogCategory {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "category_type") private String categoryType;
    private String code;
    @Column(name = "display_name") private String displayName;
    private String description;
    @Column(name = "display_order") private int displayOrder;
    @Column(name = "is_active") private boolean active = true;

    @Transient private long itemCount;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getCategoryType() { return categoryType; }
    public void setCategoryType(String v) { this.categoryType = v; }
    public String getCode() { return code; }
    public void setCode(String v) { this.code = v; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String v) { this.displayName = v; }
    public String getDescription() { return description; }
    public void setDescription(String v) { this.description = v; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int v) { this.displayOrder = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean v) { this.active = v; }
    public long getItemCount() { return itemCount; }
    public void setItemCount(long v) { this.itemCount = v; }
}
