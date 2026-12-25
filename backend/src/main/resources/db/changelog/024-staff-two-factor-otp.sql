--liquibase formatted sql

--changeset aarogyam:024-add-user-two-factor-flag
ALTER TABLE admin.admin_user
  ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT TRUE;

--changeset aarogyam:024-create-login-otp-challenge-table
CREATE TABLE IF NOT EXISTS admin.login_otp_challenge (
  challenge_id VARCHAR(64) PRIMARY KEY,
  user_id BIGINT NOT NULL,
  email VARCHAR(120) NOT NULL,
  otp_hash VARCHAR(128) NOT NULL,
  ua_hash VARCHAR(64) NOT NULL,
  ip_subnet_hash VARCHAR(64),
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  resend_count INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMP NOT NULL,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_otp_user_active
  ON admin.login_otp_challenge (user_id, consumed, expires_at);

CREATE INDEX IF NOT EXISTS idx_login_otp_expires
  ON admin.login_otp_challenge (expires_at);
