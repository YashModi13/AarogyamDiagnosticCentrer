--liquibase formatted sql

--changeset aarogyam:010-alter-admin-user-for-staff-rbac
ALTER TABLE admin.admin_user
  ADD COLUMN IF NOT EXISTS phone VARCHAR(20),
  ADD COLUMN IF NOT EXISTS created_by VARCHAR(120),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP;

--changeset aarogyam:010-create-activity-log-table
CREATE TABLE IF NOT EXISTS admin.activity_log (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id BIGINT,
  actor_username VARCHAR(120) NOT NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(80),
  details VARCHAR(800),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

--changeset aarogyam:010-alter-booking-staff-assignments
ALTER TABLE orders.booking
  ADD COLUMN IF NOT EXISTS assigned_phlebotomist_id BIGINT,
  ADD COLUMN IF NOT EXISTS assigned_phlebotomist_name VARCHAR(120),
  ADD COLUMN IF NOT EXISTS assigned_technician_id BIGINT,
  ADD COLUMN IF NOT EXISTS assigned_technician_name VARCHAR(120),
  ADD COLUMN IF NOT EXISTS assigned_pathologist_id BIGINT,
  ADD COLUMN IF NOT EXISTS assigned_pathologist_name VARCHAR(120),
  ADD COLUMN IF NOT EXISTS staff_notes VARCHAR(600),
  ADD COLUMN IF NOT EXISTS updated_by VARCHAR(120),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP;

--changeset aarogyam:010-seed-staff-role-users
-- Default password for seeded staff demo accounts: Staff@123
INSERT INTO admin.admin_user (username, full_name, phone, role, password_hash, is_active, created_by) VALUES
('manager@aarogyamdiagnostics.in', 'Centre Admin', '+91 6353 176 471', 'ADMIN', 'dfd48f36338aa36228ebb9e204bba6b4e18db0b623e25c458901edc831fb18e9', TRUE, 'SYSTEM'),
('phlebo@aarogyamdiagnostics.in', 'Ramesh Desai (Collection)', '+91 98250 11223', 'PHLEBOTOMIST', 'dfd48f36338aa36228ebb9e204bba6b4e18db0b623e25c458901edc831fb18e9', TRUE, 'SYSTEM'),
('tech@aarogyamdiagnostics.in', 'Neha Joshi (Lab Tech)', '+91 98250 22334', 'LAB_TECHNICIAN', 'dfd48f36338aa36228ebb9e204bba6b4e18db0b623e25c458901edc831fb18e9', TRUE, 'SYSTEM'),
('patho@aarogyamdiagnostics.in', 'Dr. Kavita Mehta (MD Pathologist)', '+91 98250 33445', 'PATHOLOGIST', 'dfd48f36338aa36228ebb9e204bba6b4e18db0b623e25c458901edc831fb18e9', TRUE, 'SYSTEM')
ON CONFLICT (username) DO NOTHING;
