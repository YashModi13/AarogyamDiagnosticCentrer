package com.aarogyam.web;

import com.aarogyam.AarogyamApplication;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lightweight public endpoint for external uptime / cron services (e.g., every 14 minutes)
 * to keep the Render backend service active and verify PostgreSQL connectivity.
 */
@RestController
@RequestMapping("/api/test")
public class TestKeepAliveController {
    private final JdbcTemplate jdbc;
    private final AppProperties props;
    private final AtomicLong hitCount = new AtomicLong(0);
    private volatile String lastHitAt = "";

    public TestKeepAliveController(JdbcTemplate jdbc, AppProperties props) {
        this.jdbc = jdbc;
        this.props = props;
    }

    @GetMapping("/keep-alive")
    public ResponseEntity<Map<String, Object>> keepAlive() {
        long count = hitCount.incrementAndGet();
        String now = Instant.now().toString();
        String previousHit = lastHitAt;
        lastHitAt = now;

        boolean dbUp = false;
        String dbError = "";
        try {
            Integer one = jdbc.queryForObject("SELECT 1", Integer.class);
            dbUp = one != null && one == 1;
        } catch (Exception ex) {
            dbError = ex.getMessage();
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("status", dbUp ? "UP" : "DEGRADED");
        res.put("service", "aarogyam-backend");
        res.put("isLocal", props.isLocal());
        res.put("mode", props.isLocal() ? "LOCAL" : "DNS");
        res.put("database", dbUp ? "UP" : "DOWN");
        if (!dbError.isBlank()) {
            res.put("databaseError", dbError);
        }
        res.put("timestamp", now);
        res.put("startedAt", AarogyamApplication.startedAt().toString());
        res.put("restarting", AarogyamApplication.isRestarting());
        res.put("restartCount", AarogyamApplication.restartCount());
        res.put("hitCount", count);
        res.put("previousHitAt", previousHit);
        return ResponseEntity.ok(res);
    }
}
