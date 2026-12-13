package com.aarogyam.model;

import jakarta.persistence.*;

@Entity
@Table(name = "lookup_option", schema = "cms")
public class LookupOption {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "lookup_group") private String lookupGroup;
    @Column(name = "option_code") private String optionCode;
    @Column(name = "option_label") private String optionLabel;
    @Column(name = "extra_value") private String extraValue;
    @Column(name = "display_order") private int displayOrder;
    @Column(name = "is_active") private boolean active = true;

    public Long getId() { return id; }
    public String getLookupGroup() { return lookupGroup; }
    public void setLookupGroup(String v) { this.lookupGroup = v; }
    public String getOptionCode() { return optionCode; }
    public void setOptionCode(String v) { this.optionCode = v; }
    public String getOptionLabel() { return optionLabel; }
    public void setOptionLabel(String v) { this.optionLabel = v; }
    public String getExtraValue() { return extraValue; }
    public void setExtraValue(String v) { this.extraValue = v; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int v) { this.displayOrder = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean v) { this.active = v; }
}
