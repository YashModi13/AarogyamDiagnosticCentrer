--liquibase formatted sql

--changeset aarogyam:017-add-admin-user-token-version
ALTER TABLE admin.admin_user
  ADD COLUMN IF NOT EXISTS token_version BIGINT NOT NULL DEFAULT 1;
