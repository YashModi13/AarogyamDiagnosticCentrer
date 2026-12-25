--liquibase formatted sql

--changeset aarogyam:019-create-db-backup-history
CREATE TABLE IF NOT EXISTS admin.db_backup_history (
  id BIGSERIAL PRIMARY KEY,
  operation_type VARCHAR(20) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  import_mode VARCHAR(20),
  schemas VARCHAR(120),
  source_mode VARCHAR(20),
  tables_count INT NOT NULL DEFAULT 0,
  rows_count BIGINT NOT NULL DEFAULT 0,
  duration_ms BIGINT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
  error_message VARCHAR(800),
  actor_user_id BIGINT,
  actor_username VARCHAR(120),
  actor_name VARCHAR(120),
  actor_role VARCHAR(40),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_db_backup_history_created_at
  ON admin.db_backup_history (created_at DESC, id DESC);
