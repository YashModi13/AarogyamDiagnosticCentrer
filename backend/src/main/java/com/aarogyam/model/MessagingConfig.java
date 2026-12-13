package com.aarogyam.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "messaging_config", schema = "admin")
public class MessagingConfig {
    @Id
    private Long id = 1L;
    @Column(name = "business_phone") private String businessPhone;
    @Column(name = "business_label") private String businessLabel;
    @Column(name = "auto_send_enabled") private boolean autoSendEnabled = true;
    @Column(name = "whatsapp_provider") private String whatsappProvider = "NONE";
    @Column(name = "whatsapp_phone_number_id") private String whatsappPhoneNumberId;
    @Column(name = "whatsapp_api_token") private String whatsappApiToken;
    @Column(name = "whatsapp_template_name") private String whatsappTemplateName;
    @Column(name = "whatsapp_template_lang") private String whatsappTemplateLang = "en";
    @Column(name = "whatsapp_webhook_url") private String whatsappWebhookUrl;
    @Column(name = "sms_provider") private String smsProvider = "NONE";
    @Column(name = "sms_gateway_url") private String smsGatewayUrl;
    @Column(name = "sms_gateway_token") private String smsGatewayToken;
    @Column(name = "sms_sender_id") private String smsSenderId;
    @Column(name = "updated_by") private String updatedBy;
    @Column(name = "updated_at") private LocalDateTime updatedAt;

    public Long getId() { return id; }
    public void setId(Long v) { this.id = v; }
    public String getBusinessPhone() { return businessPhone; }
    public void setBusinessPhone(String v) { this.businessPhone = v; }
    public String getBusinessLabel() { return businessLabel; }
    public void setBusinessLabel(String v) { this.businessLabel = v; }
    public boolean isAutoSendEnabled() { return autoSendEnabled; }
    public void setAutoSendEnabled(boolean v) { this.autoSendEnabled = v; }
    public String getWhatsappProvider() { return whatsappProvider; }
    public void setWhatsappProvider(String v) { this.whatsappProvider = v; }
    public String getWhatsappPhoneNumberId() { return whatsappPhoneNumberId; }
    public void setWhatsappPhoneNumberId(String v) { this.whatsappPhoneNumberId = v; }
    public String getWhatsappApiToken() { return whatsappApiToken; }
    public void setWhatsappApiToken(String v) { this.whatsappApiToken = v; }
    public String getWhatsappTemplateName() { return whatsappTemplateName; }
    public void setWhatsappTemplateName(String v) { this.whatsappTemplateName = v; }
    public String getWhatsappTemplateLang() { return whatsappTemplateLang; }
    public void setWhatsappTemplateLang(String v) { this.whatsappTemplateLang = v; }
    public String getWhatsappWebhookUrl() { return whatsappWebhookUrl; }
    public void setWhatsappWebhookUrl(String v) { this.whatsappWebhookUrl = v; }
    public String getSmsProvider() { return smsProvider; }
    public void setSmsProvider(String v) { this.smsProvider = v; }
    public String getSmsGatewayUrl() { return smsGatewayUrl; }
    public void setSmsGatewayUrl(String v) { this.smsGatewayUrl = v; }
    public String getSmsGatewayToken() { return smsGatewayToken; }
    public void setSmsGatewayToken(String v) { this.smsGatewayToken = v; }
    public String getSmsSenderId() { return smsSenderId; }
    public void setSmsSenderId(String v) { this.smsSenderId = v; }
    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String v) { this.updatedBy = v; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { this.updatedAt = v; }
}
