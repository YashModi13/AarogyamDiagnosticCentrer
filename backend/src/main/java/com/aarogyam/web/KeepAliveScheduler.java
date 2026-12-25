package com.aarogyam.web;

import com.aarogyam.AarogyamApplication;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Property-driven self keep-alive scheduler (app.keep-alive.* in application.properties).
 * Calls the configured public DNS endpoint periodically (default every 10 minutes)
 * to help keep free-tier Render instances warm when no external user hits the API.
 */
@Component
@EnableScheduling
public class KeepAliveScheduler {
    private static final Logger log = LoggerFactory.getLogger(KeepAliveScheduler.class);

    private final AppProperties props;
    private final AtomicLong pingCount = new AtomicLong(0);
    private volatile String lastPingAt = "";
    private volatile int lastHttpStatus = 0;
    private volatile boolean lastSuccess = false;
    private volatile String lastError = "";

    public KeepAliveScheduler(AppProperties props) {
        this.props = props;
    }

    @Scheduled(
            fixedDelayString = "${app.keep-alive.interval-ms:600000}",
            initialDelayString = "${app.keep-alive.initial-delay-ms:60000}")
    public void pingKeepAlive() {
        AppProperties.KeepAlive cfg = props.getKeepAlive();
        if (!cfg.isEnabled()) {
            return;
        }
        if (cfg.isOnlyWhenDns() && props.isLocal()) {
            return;
        }
        if (AarogyamApplication.isRestarting()) {
            return;
        }
        String targetUrl = cfg.getUrl() != null ? cfg.getUrl().trim() : "";
        if (targetUrl.isEmpty()) {
            log.debug("Keep-alive skipped: app.keep-alive.url is empty");
            return;
        }

        long timeoutMs = cfg.getTimeoutMs() > 0 ? cfg.getTimeoutMs() : 10_000L;
        lastPingAt = Instant.now().toString();
        long num = pingCount.incrementAndGet();

        try {
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofMillis(timeoutMs))
                    .build();
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(targetUrl))
                    .timeout(Duration.ofMillis(timeoutMs))
                    .header("User-Agent", "Aarogyam-KeepAlive-Scheduler/1.0")
                    .GET()
                    .build();
            HttpResponse<Void> resp = client.send(request, HttpResponse.BodyHandlers.discarding());
            lastHttpStatus = resp.statusCode();
            lastSuccess = resp.statusCode() >= 200 && resp.statusCode() < 400;
            lastError = "";
            log.info("Keep-alive ping #{} -> {} (HTTP {})", num, targetUrl, lastHttpStatus);
        } catch (Exception ex) {
            lastHttpStatus = 0;
            lastSuccess = false;
            lastError = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
            log.warn("Keep-alive ping #{} failed for {}: {}", num, targetUrl, lastError);
        }
    }

    public Map<String, Object> status() {
        AppProperties.KeepAlive cfg = props.getKeepAlive();
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("enabled", cfg.isEnabled());
        map.put("onlyWhenDns", cfg.isOnlyWhenDns());
        map.put("intervalMs", cfg.getIntervalMs());
        map.put("initialDelayMs", cfg.getInitialDelayMs());
        map.put("url", cfg.getUrl());
        map.put("pingCount", pingCount.get());
        map.put("lastPingAt", lastPingAt);
        map.put("lastHttpStatus", lastHttpStatus);
        map.put("lastSuccess", lastSuccess);
        if (!lastError.isBlank()) {
            map.put("lastError", lastError);
        }
        return map;
    }
}
