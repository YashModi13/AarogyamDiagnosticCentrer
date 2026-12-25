package com.aarogyam.web;

import com.aarogyam.model.MessageDispatchLog;
import com.aarogyam.repo.MessageDispatchLogRepository;
import java.time.LocalDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Central permanent audit log for every outgoing Email, SMS, and WhatsApp dispatch.
 * Never throws so logging issues cannot block authentication or notification flows.
 */
@Service
public class MessageDispatchLogService {
    private static final Logger log = LoggerFactory.getLogger(MessageDispatchLogService.class);

    private final MessageDispatchLogRepository repo;

    public MessageDispatchLogService(MessageDispatchLogRepository repo) {
        this.repo = repo;
    }

    public void record(
            String channel,
            String provider,
            String category,
            String recipient,
            String recipientName,
            String subject,
            String messageBody,
            String status,
            String errorDetail,
            String providerResponse,
            String entityType,
            Object entityId,
            String triggeredBy) {
        try {
            MessageDispatchLog entry = new MessageDispatchLog();
            entry.setChannel(upper(channel, 20, "EMAIL"));
            entry.setProvider(upper(provider, 40, "UNKNOWN"));
            entry.setCategory(upper(category, 40, "SYSTEM"));
            entry.setRecipient(trim(recipient, 180, "-"));
            entry.setRecipientName(trimNullable(recipientName, 160));
            entry.setSubject(trimNullable(subject, 255));
            entry.setMessageBody(messageBody != null && !messageBody.isBlank() ? messageBody : "(empty)");
            entry.setStatus(upper(status, 25, "FAILED"));
            entry.setErrorDetail(errorDetail != null && !errorDetail.isBlank() ? errorDetail.trim() : null);
            entry.setProviderResponse(trimNullable(providerResponse, 400));
            entry.setEntityType(upperNullable(entityType, 40));
            entry.setEntityId(entityId != null ? trimNullable(String.valueOf(entityId), 64) : null);
            entry.setTriggeredBy(trim(triggeredBy, 120, "SYSTEM"));
            entry.setCreatedAt(LocalDateTime.now());
            repo.save(entry);
        } catch (Exception ex) {
            log.warn("Failed to persist message dispatch log: {}", ex.getMessage());
        }
    }

    private static String upper(String v, int max, String fallback) {
        String s = v != null && !v.isBlank() ? v.trim().toUpperCase() : fallback;
        return s.length() > max ? s.substring(0, max) : s;
    }

    private static String upperNullable(String v, int max) {
        if (v == null || v.isBlank()) return null;
        String s = v.trim().toUpperCase();
        return s.length() > max ? s.substring(0, max) : s;
    }

    private static String trim(String v, int max, String fallback) {
        String s = v != null && !v.isBlank() ? v.trim() : fallback;
        return s.length() > max ? s.substring(0, max) : s;
    }

    private static String trimNullable(String v, int max) {
        if (v == null || v.isBlank()) return null;
        String s = v.trim();
        return s.length() > max ? s.substring(0, max) : s;
    }
}
