--liquibase formatted sql

--changeset aarogyam:007-create-admin-schema
CREATE SCHEMA IF NOT EXISTS admin;

--changeset aarogyam:007-create-admin-user-table
CREATE TABLE IF NOT EXISTS admin.admin_user (
  id BIGSERIAL PRIMARY KEY,
  username VARCHAR(120) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  role VARCHAR(40) NOT NULL DEFAULT 'SUPER_ADMIN',
  password_hash VARCHAR(128) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

--changeset aarogyam:007-seed-default-admin
INSERT INTO admin.admin_user (username, full_name, role, password_hash, is_active) VALUES
('admin@aarogyamdiagnostics.in', 'Aarogyam Administrator', 'SUPER_ADMIN', 'e86f78a8a3caf0b60d8e74e5942aa6d86dc150cd3c03338aef25b7d2d7e3acc7', TRUE)
ON CONFLICT (username) DO NOTHING;
