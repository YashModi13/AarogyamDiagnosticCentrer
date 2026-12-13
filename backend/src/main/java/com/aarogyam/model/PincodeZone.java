package com.aarogyam.model;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "pincode_zone", schema = "cms")
public class PincodeZone {
    @Id
    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "prefix_digit", length = 1, columnDefinition = "CHAR(1)")
    private String prefixDigit;
    @Column(name = "city_label") private String cityLabel;
    @Column(name = "region_name") private String regionName;
    @Column(name = "earliest_slot") private String earliestSlot;
    @Column(name = "free_home_collection") private boolean freeHomeCollection;
    @Column(name = "is_active") private boolean active = true;

    public String getPrefixDigit() { return prefixDigit; }
    public String getCityLabel() { return cityLabel; }
    public String getRegionName() { return regionName; }
    public String getEarliestSlot() { return earliestSlot; }
    public boolean isFreeHomeCollection() { return freeHomeCollection; }
    public boolean isActive() { return active; }
}
