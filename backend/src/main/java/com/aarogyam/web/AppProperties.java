package com.aarogyam.web;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app")
public class AppProperties {
    private String corsOrigin;
    private long sessionTtlSeconds;
    private String jwtSecret;
    private String whatsappCountryCode;
    private String defaultTimeSlot;
    private String defaultPaymentMode;
    private String defaultBookingStatus;
    private String defaultRxStatus;
    private String defaultInquiryStatus;
    private String metaWhatsappApiUrl;
    private String fast2smsApiUrl;
    private int defaultPageSize = 10;
    private int maxPageSize = 100;

    public String getCorsOrigin() { return corsOrigin; }
    public void setCorsOrigin(String v) { this.corsOrigin = v; }
    public long getSessionTtlSeconds() { return sessionTtlSeconds; }
    public void setSessionTtlSeconds(long v) { this.sessionTtlSeconds = v; }
    public String getJwtSecret() { return jwtSecret; }
    public void setJwtSecret(String v) { this.jwtSecret = v; }
    public String getWhatsappCountryCode() { return whatsappCountryCode; }
    public void setWhatsappCountryCode(String v) { this.whatsappCountryCode = v; }
    public String getDefaultTimeSlot() { return defaultTimeSlot; }
    public void setDefaultTimeSlot(String v) { this.defaultTimeSlot = v; }
    public String getDefaultPaymentMode() { return defaultPaymentMode; }
    public void setDefaultPaymentMode(String v) { this.defaultPaymentMode = v; }
    public String getDefaultBookingStatus() { return defaultBookingStatus; }
    public void setDefaultBookingStatus(String v) { this.defaultBookingStatus = v; }
    public String getDefaultRxStatus() { return defaultRxStatus; }
    public void setDefaultRxStatus(String v) { this.defaultRxStatus = v; }
    public String getDefaultInquiryStatus() { return defaultInquiryStatus; }
    public void setDefaultInquiryStatus(String v) { this.defaultInquiryStatus = v; }
    public String getMetaWhatsappApiUrl() { return metaWhatsappApiUrl; }
    public void setMetaWhatsappApiUrl(String v) { this.metaWhatsappApiUrl = v; }
    public String getFast2smsApiUrl() { return fast2smsApiUrl; }
    public void setFast2smsApiUrl(String v) { this.fast2smsApiUrl = v; }
    public int getDefaultPageSize() { return defaultPageSize; }
    public void setDefaultPageSize(int v) { this.defaultPageSize = v; }
    public int getMaxPageSize() { return maxPageSize; }
    public void setMaxPageSize(int v) { this.maxPageSize = v; }
}
