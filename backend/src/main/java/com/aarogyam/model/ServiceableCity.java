package com.aarogyam.model;

import jakarta.persistence.*;

@Entity
@Table(name = "serviceable_city", schema = "cms")
public class ServiceableCity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "city_name") private String cityName;
    private String pincode;
    @Column(name = "region_name") private String regionName;
    @Column(name = "earliest_slot") private String earliestSlot;
    @Column(name = "free_home_collection") private boolean freeHomeCollection;
    @Column(name = "display_order") private int displayOrder;
    @Column(name = "is_active") private boolean active = true;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getCityName() { return cityName; }
    public void setCityName(String cityName) { this.cityName = cityName; }
    public String getPincode() { return pincode; }
    public void setPincode(String pincode) { this.pincode = pincode; }
    public String getRegionName() { return regionName; }
    public void setRegionName(String regionName) { this.regionName = regionName; }
    public String getEarliestSlot() { return earliestSlot; }
    public void setEarliestSlot(String earliestSlot) { this.earliestSlot = earliestSlot; }
    public boolean isFreeHomeCollection() { return freeHomeCollection; }
    public void setFreeHomeCollection(boolean freeHomeCollection) { this.freeHomeCollection = freeHomeCollection; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
