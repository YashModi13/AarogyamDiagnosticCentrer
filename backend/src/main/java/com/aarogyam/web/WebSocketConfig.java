package com.aarogyam.web;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.HandshakeInterceptor;

/**
 * Registers /ws/staff-notifications with Zero-Trust JWT + UA/IP + Origin handshake validation.
 */
@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {
    private final StaffNotificationWebSocketHandler handler;
    private final AdminSessionService sessions;
    private final AppProperties props;

    public WebSocketConfig(
            StaffNotificationWebSocketHandler handler,
            AdminSessionService sessions,
            AppProperties props) {
        this.handler = handler;
        this.sessions = sessions;
        this.props = props;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        String[] origins = props.effectiveCorsOrigins();

        registry.addHandler(handler, props.getWs().getStaffNotificationsPath())
                .setAllowedOriginPatterns(origins)
                .addInterceptors(new HandshakeInterceptor() {
                    @Override
                    public boolean beforeHandshake(
                            ServerHttpRequest request,
                            ServerHttpResponse response,
                            WebSocketHandler wsHandler,
                            Map<String, Object> attributes) {
                        if (!(request instanceof ServletServerHttpRequest sr)) return false;
                        HttpServletRequest httpReq = sr.getServletRequest();
                        String token = httpReq.getParameter("token");
                        if (token == null || token.isBlank()) {
                            token = AdminSessionService.extractToken(httpReq);
                        }
                        var sessionOpt = sessions.validate(token, httpReq);
                        if (sessionOpt.isEmpty()) return false;
                        attributes.put(StaffNotificationWebSocketHandler.ATTR_USER_ID, sessionOpt.get().userId());
                        return true;
                    }

                    @Override
                    public void afterHandshake(
                            ServerHttpRequest request,
                            ServerHttpResponse response,
                            WebSocketHandler wsHandler,
                            Exception exception) {}
                });
    }
}
