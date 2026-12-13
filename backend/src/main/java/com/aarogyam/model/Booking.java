package com.aarogyam.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "booking", schema = "orders")
public class Booking {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "patient_name") private String patientName;
    private String phone;
    private String email;
    private String address;
    private String pincode;
    @Column(name = "item_type") private String itemType;
    @Column(name = "item_id") private Long itemId;
    @Column(name = "preferred_date") private LocalDate preferredDate;
    @Column(name = "time_slot") private String timeSlot;
    @Column(name = "home_collection") private boolean homeCollection;
    @Column(name = "items_summary") private String itemsSummary;
    @Column(name = "total_amount") private BigDecimal totalAmount;
    @Column(name = "discount_amount") private BigDecimal discountAmount = BigDecimal.ZERO;
    @Column(name = "promo_code") private String promoCode;
    @Column(name = "patient_count") private int patientCount = 1;
    @Column(name = "payment_mode") private String paymentMode = "PAY_ON_COLLECTION";
    private String status = "PENDING";
    @Column(name = "assigned_phlebotomist_id") private Long assignedPhlebotomistId;
    @Column(name = "assigned_phlebotomist_name") private String assignedPhlebotomistName;
    @Column(name = "assigned_technician_id") private Long assignedTechnicianId;
    @Column(name = "assigned_technician_name") private String assignedTechnicianName;
    @Column(name = "assigned_pathologist_id") private Long assignedPathologistId;
    @Column(name = "assigned_pathologist_name") private String assignedPathologistName;
    @Column(name = "staff_notes") private String staffNotes;
    @Column(name = "updated_by") private String updatedBy;
    @Column(name = "updated_at") private LocalDateTime updatedAt;
    @Column(name = "created_at") private LocalDateTime createdAt = LocalDateTime.now();
    @Column(name = "whatsapp_sent") private boolean whatsappSent = false;
    @Column(name = "whatsapp_sent_status") private String whatsappSentStatus;
    @Column(name = "whatsapp_sent_at") private LocalDateTime whatsappSentAt;
    @Column(name = "whatsapp_sent_by") private String whatsappSentBy;
    @Column(name = "whatsapp_delivery_state") private String whatsappDeliveryState = "NOT_CONFIGURED";
    @Column(name = "whatsapp_error") private String whatsappError;
    @Column(name = "sms_sent") private boolean smsSent = false;
    @Column(name = "sms_sent_status") private String smsSentStatus;
    @Column(name = "sms_sent_at") private LocalDateTime smsSentAt;
    @Column(name = "sms_sent_by") private String smsSentBy;
    @Column(name = "sms_delivery_state") private String smsDeliveryState = "NOT_CONFIGURED";
    @Column(name = "sms_error") private String smsError;

    @Transient private String latestAlertStatus;
    @Transient private boolean latestAlertRead;
    @Transient private String latestAlertMessage;
    @Transient private LocalDateTime latestAlertAt;
    @Transient private int alertCount;

    public Long getId() { return id; }
    public String getPatientName() { return patientName; }
    public void setPatientName(String v) { this.patientName = v; }
    public String getPhone() { return phone; }
    public void setPhone(String v) { this.phone = v; }
    public String getEmail() { return email; }
    public void setEmail(String v) { this.email = v; }
    public String getAddress() { return address; }
    public void setAddress(String v) { this.address = v; }
    public String getPincode() { return pincode; }
    public void setPincode(String v) { this.pincode = v; }
    public String getItemType() { return itemType; }
    public void setItemType(String v) { this.itemType = v; }
    public Long getItemId() { return itemId; }
    public void setItemId(Long v) { this.itemId = v; }
    public LocalDate getPreferredDate() { return preferredDate; }
    public void setPreferredDate(LocalDate v) { this.preferredDate = v; }
    public String getTimeSlot() { return timeSlot; }
    public void setTimeSlot(String v) { this.timeSlot = v; }
    public boolean isHomeCollection() { return homeCollection; }
    public void setHomeCollection(boolean v) { this.homeCollection = v; }
    public String getItemsSummary() { return itemsSummary; }
    public void setItemsSummary(String v) { this.itemsSummary = v; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal v) { this.totalAmount = v; }
    public BigDecimal getDiscountAmount() { return discountAmount; }
    public void setDiscountAmount(BigDecimal v) { this.discountAmount = v; }
    public String getPromoCode() { return promoCode; }
    public void setPromoCode(String v) { this.promoCode = v; }
    public int getPatientCount() { return patientCount; }
    public void setPatientCount(int v) { this.patientCount = v; }
    public String getPaymentMode() { return paymentMode; }
    public void setPaymentMode(String v) { this.paymentMode = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public Long getAssignedPhlebotomistId() { return assignedPhlebotomistId; }
    public void setAssignedPhlebotomistId(Long v) { this.assignedPhlebotomistId = v; }
    public String getAssignedPhlebotomistName() { return assignedPhlebotomistName; }
    public void setAssignedPhlebotomistName(String v) { this.assignedPhlebotomistName = v; }
    public Long getAssignedTechnicianId() { return assignedTechnicianId; }
    public void setAssignedTechnicianId(Long v) { this.assignedTechnicianId = v; }
    public String getAssignedTechnicianName() { return assignedTechnicianName; }
    public void setAssignedTechnicianName(String v) { this.assignedTechnicianName = v; }
    public Long getAssignedPathologistId() { return assignedPathologistId; }
    public void setAssignedPathologistId(Long v) { this.assignedPathologistId = v; }
    public String getAssignedPathologistName() { return assignedPathologistName; }
    public void setAssignedPathologistName(String v) { this.assignedPathologistName = v; }
    public String getStaffNotes() { return staffNotes; }
    public void setStaffNotes(String v) { this.staffNotes = v; }
    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String v) { this.updatedBy = v; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { this.updatedAt = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public boolean isWhatsappSent() { return whatsappSent; }
    public void setWhatsappSent(boolean v) { this.whatsappSent = v; }
    public String getWhatsappSentStatus() { return whatsappSentStatus; }
    public void setWhatsappSentStatus(String v) { this.whatsappSentStatus = v; }
    public LocalDateTime getWhatsappSentAt() { return whatsappSentAt; }
    public void setWhatsappSentAt(LocalDateTime v) { this.whatsappSentAt = v; }
    public String getWhatsappSentBy() { return whatsappSentBy; }
    public void setWhatsappSentBy(String v) { this.whatsappSentBy = v; }
    public String getWhatsappDeliveryState() { return whatsappDeliveryState; }
    public void setWhatsappDeliveryState(String v) { this.whatsappDeliveryState = v; }
    public String getWhatsappError() { return whatsappError; }
    public void setWhatsappError(String v) { this.whatsappError = v; }
    public boolean isSmsSent() { return smsSent; }
    public void setSmsSent(boolean v) { this.smsSent = v; }
    public String getSmsSentStatus() { return smsSentStatus; }
    public void setSmsSentStatus(String v) { this.smsSentStatus = v; }
    public LocalDateTime getSmsSentAt() { return smsSentAt; }
    public void setSmsSentAt(LocalDateTime v) { this.smsSentAt = v; }
    public String getSmsSentBy() { return smsSentBy; }
    public void setSmsSentBy(String v) { this.smsSentBy = v; }
    public String getSmsDeliveryState() { return smsDeliveryState; }
    public void setSmsDeliveryState(String v) { this.smsDeliveryState = v; }
    public String getSmsError() { return smsError; }
    public void setSmsError(String v) { this.smsError = v; }

    public boolean isWhatsappSentForCurrentStatus() {
        return whatsappSent && status != null && status.equalsIgnoreCase(whatsappSentStatus);
    }
    public boolean isSmsSentForCurrentStatus() {
        return smsSent && status != null && status.equalsIgnoreCase(smsSentStatus);
    }

    public String getLatestAlertStatus() { return latestAlertStatus; }
    public void setLatestAlertStatus(String v) { this.latestAlertStatus = v; }
    public boolean isLatestAlertRead() { return latestAlertRead; }
    public void setLatestAlertRead(boolean v) { this.latestAlertRead = v; }
    public String getLatestAlertMessage() { return latestAlertMessage; }
    public void setLatestAlertMessage(String v) { this.latestAlertMessage = v; }
    public LocalDateTime getLatestAlertAt() { return latestAlertAt; }
    public void setLatestAlertAt(LocalDateTime v) { this.latestAlertAt = v; }
    public int getAlertCount() { return alertCount; }
    public void setAlertCount(int v) { this.alertCount = v; }
}
