package com.aarogyam.web;

import com.aarogyam.model.StaffNotification;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * Authenticated, user-scoped WebSocket handler for real-time staff notifications.
 * Each connection is strictly keyed by the verified JWT userId (zero IDOR cross-talk).
 */
@Component
public class StaffNotificationWebSocketHandler extends TextWebSocketHandler {
    private static final Logger log = LoggerFactory.getLogger(StaffNotificationWebSocketHandler.class);
    static final String ATTR_USER_ID = "wsUserId";

    private final ObjectMapper mapper = new ObjectMapper();
    private final Map<Long, Set<WebSocketSession>> sessionsByUser = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        Object uidObj = session.getAttributes().get(ATTR_USER_ID);
        if (!(uidObj instanceof Long uid)) {
            closeQuietly(session, CloseStatus.NOT_ACCEPTABLE);
            return;
        }
        sessionsByUser.computeIfAbsent(uid, k -> ConcurrentHashMap.newKeySet()).add(session);
        sendJson(session, Map.of("type", "CONNECTED", "userId", uid));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        if ("PING".equalsIgnoreCase(message.getPayload().trim())) {
            sendJson(session, Map.of("type", "PONG"));
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        removeSession(session);
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        removeSession(session);
    }

    public void pushNotification(Long userId, StaffNotification notification, long unreadCount) {
        Set<WebSocketSession> userSessions = sessionsByUser.get(userId);
        if (userSessions == null || userSessions.isEmpty()) return;

        Map<String, Object> notifMap = new LinkedHashMap<>();
        notifMap.put("id", notification.getId());
        notifMap.put("category", notification.getCategory());
        notifMap.put("severity", notification.getSeverity());
        notifMap.put("title", notification.getTitle());
        notifMap.put("message", notification.getMessage());
        notifMap.put("entityType", notification.getEntityType());
        notifMap.put("entityId", notification.getEntityId());
        notifMap.put("read", notification.isRead());
        notifMap.put("createdAt", notification.getCreatedAt() != null ? notification.getCreatedAt().toString() : null);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "NOTIFICATION");
        payload.put("unreadCount", unreadCount);
        payload.put("notification", notifMap);

        for (WebSocketSession ws : userSessions) {
            if (ws.isOpen()) {
                sendJson(ws, payload);
            } else {
                userSessions.remove(ws);
            }
        }
    }

    public void pushUnreadCount(Long userId, long unreadCount) {
        Set<WebSocketSession> userSessions = sessionsByUser.get(userId);
        if (userSessions == null || userSessions.isEmpty()) return;
        Map<String, Object> payload = Map.of("type", "UNREAD_COUNT", "unreadCount", unreadCount);
        for (WebSocketSession ws : userSessions) {
            if (ws.isOpen()) sendJson(ws, payload);
        }
    }

    private void removeSession(WebSocketSession session) {
        Object uidObj = session.getAttributes().get(ATTR_USER_ID);
        if (uidObj instanceof Long uid) {
            Set<WebSocketSession> set = sessionsByUser.get(uid);
            if (set != null) {
                set.remove(session);
                if (set.isEmpty()) sessionsByUser.remove(uid);
            }
        }
    }

    private void sendJson(WebSocketSession session, Object payload) {
        try {
            synchronized (session) {
                if (session.isOpen()) {
                    session.sendMessage(new TextMessage(mapper.writeValueAsString(payload)));
                }
            }
        } catch (IOException ex) {
            log.debug("WebSocket send failed, dropping session: {}", ex.getMessage());
            removeSession(session);
        }
    }

    private void closeQuietly(WebSocketSession session, CloseStatus status) {
        try { session.close(status); } catch (IOException ignored) {}
    }
}
