package com.aarogyam.web;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Selects Local PostgreSQL (app.is-local=true) or Neon DNS PostgreSQL (app.is-local=false)
 * from AppProperties in application.properties.
 */
@Configuration
public class DataSourceConfig {
    private static final Logger log = LoggerFactory.getLogger(DataSourceConfig.class);

    @Bean
    public DataSource dataSource(AppProperties props) {
        AppProperties.EnvTarget target = props.activeEnv();
        String jdbcUrl = normalizeJdbcUrl(target.getDbUrl());

        HikariConfig cfg = new HikariConfig();
        cfg.setDriverClassName("org.postgresql.Driver");
        cfg.setJdbcUrl(jdbcUrl);
        cfg.setUsername(target.getDbUsername());
        cfg.setPassword(target.getDbPassword());

        if (!props.isLocal()) {
            // Neon serverless Postgres pool tuning (avoids stale sockets across idle scale-to-zero)
            cfg.setMaximumPoolSize(5);
            cfg.setMinimumIdle(1);
            cfg.setIdleTimeout(240000L);
            cfg.setMaxLifetime(540000L);
            cfg.setConnectionTimeout(30000L);
            cfg.setKeepaliveTime(120000L);
        }

        log.info("Initializing DataSource in {} mode -> {}", props.isLocal() ? "LOCAL" : "DNS", jdbcUrl);
        return new HikariDataSource(cfg);
    }

    private static String normalizeJdbcUrl(String raw) {
        if (raw == null) return "";
        String url = raw.trim().replace("channel_binding=", "channelBinding=");
        if (url.startsWith("postgresql://") || url.startsWith("postgres://")) {
            int schemeEnd = url.indexOf("://") + 3;
            int atIdx = url.indexOf('@', schemeEnd);
            String hostAndPath = atIdx >= 0 ? url.substring(atIdx + 1) : url.substring(schemeEnd);
            return "jdbc:postgresql://" + hostAndPath;
        }
        return url;
    }
}
