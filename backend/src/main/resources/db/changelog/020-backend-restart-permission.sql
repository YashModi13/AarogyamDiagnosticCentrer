--liquibase formatted sql

--changeset aarogyam:020-add-backend-restart-permission
UPDATE admin.role_permission
SET allowed_actions = allowed_actions || ',RESTART_BACKEND'
WHERE role_code = 'SUPER_ADMIN'
  AND POSITION('RESTART_BACKEND' IN COALESCE(allowed_actions, '')) = 0;
