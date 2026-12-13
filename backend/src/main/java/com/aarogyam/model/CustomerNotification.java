package com.aarogyam.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "customer_notification", schema = "orders")
public class CustomerNotification {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "booking_id") private Long bookingId;
    private String phone;
    @Column(name = "patient_name") private String patientName;
    private String status;
    private String title;
    private String message;
    @Column(name = "is_read") private boolean read = false;
    @Column(name = "created_at") private LocalDateTime createdAt = LocalDateTime.now();
    @Column(name = "whatsapp_sent") private boolean whatsappSent = false;
    @Column(name = "whatsapp_sent_at") private LocalDateTime whatsappSentAt;
    @Column(name = "whatsapp_sent_by") private String whatsappSentBy;
    @Column(name = "whatsapp_delivery_state") private String whatsappDeliveryState = "NOT_CONFIGURED";
    @Column(name = "whatsapp_error") private String whatsappError;
    @Column(name = "sms_sent") private boolean smsSent = false;
    @Column(name = "sms_sent_at") private LocalDateTime smsSentAt;
    @Column(name = "sms_sent_by") private String smsSentBy;
    @Column(name = "sms_delivery_state") private String smsDeliveryState = "NOT_CONFIGURED";
    @Column(name = "sms_error") private String smsError;

    public Long getId() { return id; }
    public Long getBookingId() { return bookingId; }
    public void setBookingId(Long v) { this.bookingId = v; }
    public String getPhone() { return phone; }
    public void setPhone(String v) { this.phone = v; }
    public String getPatientName() { return patientName; }
    public void setPatientName(String v) { this.patientName = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { this.title = v; }
    public String getMessage() { return message; }
    public void setMessage(String v) { this.message = v; }
    public boolean isRead() { return read; }
    public void setRead(boolean v) { this.read = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public boolean isWhatsappSent() { return whatsappSent; }
    public void setWhatsappSent(boolean v) { this.whatsappSent = v; }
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
    public LocalDateTime getSmsSentAt() { return smsSentAt; }
    public void setSmsSentAt(LocalDateTime v) { this.smsSentAt = v; }
    public String getSmsSentBy() { return smsSentBy; }
    public void setSmsSentBy(String v) { this.smsSentBy = v; }
    public String getSmsDeliveryState() { return smsDeliveryState; }
    public void setSmsDeliveryState(String v) { this.smsDeliveryState = v; }
    public String getSmsError() { return smsError; }
    public void setSmsError(String v) { this.smsError = v; }
}
