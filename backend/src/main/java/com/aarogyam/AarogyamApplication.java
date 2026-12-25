package com.aarogyam;

import java.time.Instant;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ConfigurableApplicationContext;

@SpringBootApplication
public class AarogyamApplication {
    private static final Logger log = LoggerFactory.getLogger(AarogyamApplication.class);

    private static volatile ConfigurableApplicationContext context;
    private static volatile String[] savedArgs = new String[0];
    private static volatile Instant startedAt = Instant.now();
    private static final AtomicBoolean restarting = new AtomicBoolean(false);
    private static final AtomicInteger restartCount = new AtomicInteger(0);

    public static void main(String[] args) {
        savedArgs = args != null ? args : new String[0];
        startedAt = Instant.now();
        context = SpringApplication.run(AarogyamApplication.class, savedArgs);
    }

    public static Instant startedAt() {
        return startedAt;
    }

    public static boolean isRestarting() {
        return restarting.get();
    }

    public static int restartCount() {
        return restartCount.get();
    }

    /**
     * Gracefully restarts the Spring Boot application context on a non-daemon thread
     * after a short delay so the HTTP 202 response finishes flushing to the caller.
     *
     * @return true if a restart was scheduled, false if one is already in progress.
     */
    public static boolean requestRestart() {
        if (!restarting.compareAndSet(false, true)) {
            return false;
        }
        Thread restartThread = new Thread(() -> {
            try {
                Thread.sleep(600L);
                log.info("Restarting AarogyamApplication context...");
                ConfigurableApplicationContext oldCtx = context;
                if (oldCtx != null && oldCtx.isActive()) {
                    oldCtx.close();
                }
                startedAt = Instant.now();
                ConfigurableApplicationContext newCtx = SpringApplication.run(AarogyamApplication.class, savedArgs);
                context = newCtx;
                restartCount.incrementAndGet();
                log.info("AarogyamApplication restarted successfully (restart #{})", restartCount.get());
            } catch (Exception ex) {
                log.error("Failed to restart AarogyamApplication", ex);
            } finally {
                restarting.set(false);
            }
        }, "aarogyam-restart");
        restartThread.setDaemon(false);
        restartThread.start();
        return true;
    }
}
