package com.aarogyam.web;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app")
public class AppProperties {
    private boolean isLocal = true;
    private final EnvTarget local = new EnvTarget();
    private final EnvTarget dns = new EnvTarget();

    private String corsOrigin;
    private long sessionExpireHours = 8;
    private long sessionTtlSeconds = 0;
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
    private boolean bindTokenUa = true;
    private boolean bindTokenIp = true;
    private final Security security = new Security();
    private final Defaults defaults = new Defaults();
    private final Ws ws = new Ws();
    private final Upload upload = new Upload();
    private final Mail mail = new Mail();
    private final TwoFactor twoFactor = new TwoFactor();
    private final KeepAlive keepAlive = new KeepAlive();

    public static class Security {
        private int maxFailedLoginAttempts = 5;
        private int lockoutMinutes = 15;
        private int loginRateLimitPerMin = 20;
        private int publicWriteRateLimitPerMin = 30;
        private int trackRateLimitPerMin = 40;
        private int sessionTouchIntervalSeconds = 60;

        public int getMaxFailedLoginAttempts() { return maxFailedLoginAttempts; }
        public void setMaxFailedLoginAttempts(int v) { this.maxFailedLoginAttempts = v; }
        public int getLockoutMinutes() { return lockoutMinutes; }
        public void setLockoutMinutes(int v) { this.lockoutMinutes = v; }
        public int getLoginRateLimitPerMin() { return loginRateLimitPerMin; }
        public void setLoginRateLimitPerMin(int v) { this.loginRateLimitPerMin = v; }
        public int getPublicWriteRateLimitPerMin() { return publicWriteRateLimitPerMin; }
        public void setPublicWriteRateLimitPerMin(int v) { this.publicWriteRateLimitPerMin = v; }
        public int getTrackRateLimitPerMin() { return trackRateLimitPerMin; }
        public void setTrackRateLimitPerMin(int v) { this.trackRateLimitPerMin = v; }
        public int getSessionTouchIntervalSeconds() { return sessionTouchIntervalSeconds; }
        public void setSessionTouchIntervalSeconds(int v) { this.sessionTouchIntervalSeconds = v; }
    }

    public static class Defaults {
        private String themeCode = "midnight-indigo";
        private String avatarColor = "#4E47B5";

        public String getThemeCode() { return themeCode; }
        public void setThemeCode(String v) { this.themeCode = v; }
        public String getAvatarColor() { return avatarColor; }
        public void setAvatarColor(String v) { this.avatarColor = v; }
    }

    public static class Ws {
        private String staffNotificationsPath = "/ws/staff-notifications";

        public String getStaffNotificationsPath() { return staffNotificationsPath; }
        public void setStaffNotificationsPath(String v) { this.staffNotificationsPath = v; }
    }

    public static class Upload {
        private long maxRxBytes = 10L * 1024 * 1024;

        public long getMaxRxBytes() { return maxRxBytes; }
        public void setMaxRxBytes(long v) { this.maxRxBytes = v; }
    }

    public static class Mail {
        private boolean enabled = true;
        private String provider = "auto";
        private long httpTimeoutMs = 10_000L;
        private int dailyLimit = 300;
        private int dailyWarnPercent = 80;
        private String from = "";
        private String fromName = "";
        private String logoUrl = "";
        private String notifyStaffCategories = "";
        private final BrevoConfig brevo = new BrevoConfig();
        private final HttpEmailProvider resend = new HttpEmailProvider();

        public static class HttpEmailProvider {
            private String apiUrl = "";
            private String apiKey = "";

            public String getApiUrl() { return apiUrl; }
            public void setApiUrl(String v) { this.apiUrl = v; }
            public String getApiKey() { return apiKey; }
            public void setApiKey(String v) { this.apiKey = v; }
        }

        public static class BrevoConfig extends HttpEmailProvider {
            private String smsApiUrl = "";
            private String smsSender = "";
            private String whatsappApiUrl = "";
            private String whatsappSenderNumber = "";
            private long whatsappTemplateId = 0L;

            public String getSmsApiUrl() { return smsApiUrl; }
            public void setSmsApiUrl(String v) { this.smsApiUrl = v; }
            public String getSmsSender() { return smsSender; }
            public void setSmsSender(String v) { this.smsSender = v; }
            public String getWhatsappApiUrl() { return whatsappApiUrl; }
            public void setWhatsappApiUrl(String v) { this.whatsappApiUrl = v; }
            public String getWhatsappSenderNumber() { return whatsappSenderNumber; }
            public void setWhatsappSenderNumber(String v) { this.whatsappSenderNumber = v; }
            public long getWhatsappTemplateId() { return whatsappTemplateId; }
            public void setWhatsappTemplateId(long v) { this.whatsappTemplateId = v; }
        }

        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean v) { this.enabled = v; }
        public String getProvider() { return provider; }
        public void setProvider(String v) { this.provider = v; }
        public long getHttpTimeoutMs() { return httpTimeoutMs; }
        public void setHttpTimeoutMs(long v) { this.httpTimeoutMs = v; }
        public int getDailyLimit() { return dailyLimit; }
        public void setDailyLimit(int v) { this.dailyLimit = v; }
        public int getDailyWarnPercent() { return dailyWarnPercent; }
        public void setDailyWarnPercent(int v) { this.dailyWarnPercent = v; }
        public String getFrom() { return from; }
        public void setFrom(String v) { this.from = v; }
        public String getFromName() { return fromName; }
        public void setFromName(String v) { this.fromName = v; }
        public String getLogoUrl() { return logoUrl; }
        public void setLogoUrl(String v) { this.logoUrl = v; }
        public String getNotifyStaffCategories() { return notifyStaffCategories; }
        public void setNotifyStaffCategories(String v) { this.notifyStaffCategories = v; }
        public BrevoConfig getBrevo() { return brevo; }
        public HttpEmailProvider getResend() { return resend; }
    }

    public static class TwoFactor {
        private boolean enabled = true;
        private int otpLength = 6;
        private int otpExpireMinutes = 5;
        private int maxAttempts = 5;
        private int maxResends = 3;
        private int resendCooldownSeconds = 30;

        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean v) { this.enabled = v; }
        public int getOtpLength() { return otpLength; }
        public void setOtpLength(int v) { this.otpLength = v; }
        public int getOtpExpireMinutes() { return otpExpireMinutes; }
        public void setOtpExpireMinutes(int v) { this.otpExpireMinutes = v; }
        public int getMaxAttempts() { return maxAttempts; }
        public void setMaxAttempts(int v) { this.maxAttempts = v; }
        public int getMaxResends() { return maxResends; }
        public void setMaxResends(int v) { this.maxResends = v; }
        public int getResendCooldownSeconds() { return resendCooldownSeconds; }
        public void setResendCooldownSeconds(int v) { this.resendCooldownSeconds = v; }
    }

    public static class KeepAlive {
        private boolean enabled = true;
        private boolean onlyWhenDns = true;
        private long intervalMs = 600_000L;
        private long initialDelayMs = 60_000L;
        private long timeoutMs = 10_000L;
        private String url = "";

        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean v) { this.enabled = v; }
        public boolean isOnlyWhenDns() { return onlyWhenDns; }
        public void setOnlyWhenDns(boolean v) { this.onlyWhenDns = v; }
        public long getIntervalMs() { return intervalMs; }
        public void setIntervalMs(long v) { this.intervalMs = v; }
        public long getInitialDelayMs() { return initialDelayMs; }
        public void setInitialDelayMs(long v) { this.initialDelayMs = v; }
        public long getTimeoutMs() { return timeoutMs; }
        public void setTimeoutMs(long v) { this.timeoutMs = v; }
        public String getUrl() { return url; }
        public void setUrl(String v) { this.url = v; }
    }

    public static class EnvTarget {
        private String dbUrl;
        private String dbUsername;
        private String dbPassword;
        private String corsOrigin;

        public String getDbUrl() { return dbUrl; }
        public void setDbUrl(String v) { this.dbUrl = v; }
        public String getDbUsername() { return dbUsername; }
        public void setDbUsername(String v) { this.dbUsername = v; }
        public String getDbPassword() { return dbPassword; }
        public void setDbPassword(String v) { this.dbPassword = v; }
        public String getCorsOrigin() { return corsOrigin; }
        public void setCorsOrigin(String v) { this.corsOrigin = v; }
    }

    public EnvTarget activeEnv() {
        return isLocal ? local : dns;
    }

    public String[] effectiveCorsOrigins() {
        String activeCors = activeEnv().getCorsOrigin();
        if (activeCors == null || activeCors.isBlank()) {
            activeCors = corsOrigin;
        }
        if (activeCors == null || activeCors.isBlank()) {
            return new String[0];
        }
        return java.util.Arrays.stream(activeCors.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toArray(String[]::new);
    }

    public boolean isLocal() { return isLocal; }
    public void setIsLocal(boolean v) { this.isLocal = v; }
    public EnvTarget getLocal() { return local; }
    public EnvTarget getDns() { return dns; }

    public String getCorsOrigin() { return corsOrigin; }
    public void setCorsOrigin(String v) { this.corsOrigin = v; }
    public long getSessionExpireHours() { return sessionExpireHours; }
    public void setSessionExpireHours(long v) { this.sessionExpireHours = v; }
    public long getSessionTtlSeconds() { return sessionTtlSeconds; }
    public void setSessionTtlSeconds(long v) { this.sessionTtlSeconds = v; }
    public long effectiveSessionTtlSeconds() {
        if (sessionTtlSeconds > 0) return sessionTtlSeconds;
        return (sessionExpireHours > 0 ? sessionExpireHours : 8L) * 3600L;
    }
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
    public boolean isBindTokenUa() { return bindTokenUa; }
    public void setBindTokenUa(boolean v) { this.bindTokenUa = v; }
    public boolean isBindTokenIp() { return bindTokenIp; }
    public void setBindTokenIp(boolean v) { this.bindTokenIp = v; }
    public Security getSecurity() { return security; }
    public Defaults getDefaults() { return defaults; }
    public Ws getWs() { return ws; }
    public Upload getUpload() { return upload; }
    public Mail getMail() { return mail; }
    public TwoFactor getTwoFactor() { return twoFactor; }
    public KeepAlive getKeepAlive() { return keepAlive; }
}
