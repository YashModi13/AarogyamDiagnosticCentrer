--liquibase formatted sql

--changeset aarogyam:026-add-otp-challenge-channel
ALTER TABLE admin.login_otp_challenge
  ADD COLUMN IF NOT EXISTS channel VARCHAR(20) NOT NULL DEFAULT 'EMAIL';
