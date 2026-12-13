--liquibase formatted sql

--changeset aarogyam:015-create-role-permission-table
CREATE TABLE IF NOT EXISTS admin.role_permission (
  role_code VARCHAR(40) PRIMARY KEY,
  role_title VARCHAR(100) NOT NULL,
  work_scope VARCHAR(300) NOT NULL,
  allowed_pages VARCHAR(500) NOT NULL,
  allowed_actions VARCHAR(500) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO admin.role_permission (role_code, role_title, work_scope, allowed_pages, allowed_actions, is_active) VALUES
(
  'SUPER_ADMIN',
  'Super Admin Console',
  'Full platform control: staff user lifecycle, role matrix, activity audit trail, operations, catalog & CMS.',
  'OVERVIEW,BOOKINGS,MESSAGES,PRESCRIPTIONS,INQUIRIES,PACKAGES,TESTS,CATEGORIES,OFFERS,CMS_SECTIONS,CMS_SETTINGS,CMS_CONTENT,USERS,AUDIT_LOGS',
  'ASSIGN_STAFF,UPDATE_ANY_STATUS,DELETE_BOOKING,AUTO_SEND,MANAGE_GATEWAY,MANAGE_PRESCRIPTIONS,DELETE_PRESCRIPTION,MANAGE_INQUIRIES,MANAGE_CATALOG,MANAGE_CMS,MANAGE_USERS,VIEW_AUDIT_LOGS',
  TRUE
),
(
  'ADMIN',
  'Centre Admin Console',
  'Centre operations, staff assignment, bookings, business messaging, prescriptions, inquiries, catalog & website CMS.',
  'OVERVIEW,BOOKINGS,MESSAGES,PRESCRIPTIONS,INQUIRIES,PACKAGES,TESTS,CATEGORIES,OFFERS,CMS_SECTIONS,CMS_SETTINGS,CMS_CONTENT',
  'ASSIGN_STAFF,UPDATE_ANY_STATUS,DELETE_BOOKING,AUTO_SEND,MANAGE_GATEWAY,MANAGE_PRESCRIPTIONS,DELETE_PRESCRIPTION,MANAGE_INQUIRIES,MANAGE_CATALOG,MANAGE_CMS',
  TRUE
),
(
  'PHLEBOTOMIST',
  'Phlebotomist Collection Portal',
  'Home & walk-in sample collection queue: confirm slots, add collection notes, mark samples collected & notify customer.',
  'OVERVIEW,BOOKINGS',
  'CONFIRM_VISIT,MARK_SAMPLE_COLLECTED,ADD_NOTES,AUTO_SEND',
  TRUE
),
(
  'LAB_TECHNICIAN',
  'Lab Technician Processing Portal',
  'Automated analyzer bench queue: process collected samples, log barcode/analyzer notes & advance to Lab Processing.',
  'OVERVIEW,BOOKINGS',
  'MARK_PROCESSING,ADD_NOTES,AUTO_SEND',
  TRUE
),
(
  'PATHOLOGIST',
  'Pathologist MD Sign-Off Portal',
  'Clinical verification & report release queue: review prescriptions, add sign-off notes & release REPORT_READY.',
  'OVERVIEW,BOOKINGS,PRESCRIPTIONS',
  'MARK_REPORT_READY,ADD_NOTES,REVIEW_PRESCRIPTIONS,AUTO_SEND',
  TRUE
)
ON CONFLICT (role_code) DO UPDATE SET
  role_title = EXCLUDED.role_title,
  work_scope = EXCLUDED.work_scope,
  allowed_pages = EXCLUDED.allowed_pages,
  allowed_actions = EXCLUDED.allowed_actions,
  is_active = EXCLUDED.is_active;
