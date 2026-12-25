--liquibase formatted sql

--changeset aarogyam:018-add-db-backup-permission
UPDATE admin.role_permission
SET allowed_pages = allowed_pages || ',DB_BACKUP'
WHERE role_code = 'SUPER_ADMIN'
  AND POSITION('DB_BACKUP' IN COALESCE(allowed_pages, '')) = 0;

UPDATE admin.role_permission
SET allowed_actions = allowed_actions || ',EXPORT_DATABASE'
WHERE role_code = 'SUPER_ADMIN'
  AND POSITION('EXPORT_DATABASE' IN COALESCE(allowed_actions, '')) = 0;

UPDATE admin.role_permission
SET allowed_actions = allowed_actions || ',IMPORT_DATABASE'
WHERE role_code = 'SUPER_ADMIN'
  AND POSITION('IMPORT_DATABASE' IN COALESCE(allowed_actions, '')) = 0;
