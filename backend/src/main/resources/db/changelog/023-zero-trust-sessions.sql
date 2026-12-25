--liquibase formatted sql

--changeset aarogyam:023-create-user-session-table
CREATE TABLE IF NOT EXISTS admin.user_session (
  jti VARCHAR(64) PRIMARY KEY,
  user_id BIGINT NOT NULL,
  username VARCHAR(120) NOT NULL,
  role VARCHAR(40) NOT NULL,
  ua_hash VARCHAR(64) NOT NULL,
  ip_subnet_hash VARCHAR(64),
  last_ip VARCHAR(64),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMP NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMP NOT NULL,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  revoke_reason VARCHAR(200)
);

CREATE INDEX IF NOT EXISTS idx_user_session_user_active
  ON admin.user_session (user_id, is_revoked, expires_at);

CREATE INDEX IF NOT EXISTS idx_user_session_expires
  ON admin.user_session (expires_at);
