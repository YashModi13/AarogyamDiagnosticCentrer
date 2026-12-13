package com.aarogyam.model;

import jakarta.persistence.*;

@Entity
@Table(name = "collection_slot", schema = "cms")
public class CollectionSlot {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "slot_value") private String slotValue;
    @Column(name = "slot_label") private String slotLabel;
    @Column(name = "display_order") private int displayOrder;
    @Column(name = "is_active") private boolean active = true;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getSlotValue() { return slotValue; }
    public void setSlotValue(String slotValue) { this.slotValue = slotValue; }
    public String getSlotLabel() { return slotLabel; }
    public void setSlotLabel(String slotLabel) { this.slotLabel = slotLabel; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
