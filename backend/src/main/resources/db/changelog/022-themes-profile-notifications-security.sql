--liquibase formatted sql

--changeset aarogyam:022-create-ui-theme-table
CREATE TABLE IF NOT EXISTS admin.ui_theme (
  theme_code VARCHAR(40) PRIMARY KEY,
  theme_name VARCHAR(80) NOT NULL,
  description VARCHAR(200),
  mode VARCHAR(12) NOT NULL DEFAULT 'LIGHT',
  sidebar_bg VARCHAR(20) NOT NULL,
  sidebar_text VARCHAR(20) NOT NULL,
  sidebar_muted VARCHAR(20) NOT NULL,
  sidebar_active_bg VARCHAR(20) NOT NULL,
  sidebar_active_text VARCHAR(20) NOT NULL DEFAULT '#FFFFFF',
  primary_color VARCHAR(20) NOT NULL,
  primary_mid_color VARCHAR(20) NOT NULL,
  accent_color VARCHAR(20) NOT NULL,
  accent_hover_color VARCHAR(20) NOT NULL,
  bg_color VARCHAR(20) NOT NULL,
  surface_color VARCHAR(20) NOT NULL,
  topbar_bg VARCHAR(20) NOT NULL,
  border_color VARCHAR(20) NOT NULL,
  text_color VARCHAR(20) NOT NULL,
  muted_color VARCHAR(20) NOT NULL,
  table_head_bg VARCHAR(20) NOT NULL,
  table_hover_bg VARCHAR(20) NOT NULL,
  input_bg VARCHAR(20) NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO admin.ui_theme (
  theme_code, theme_name, description, mode,
  sidebar_bg, sidebar_text, sidebar_muted, sidebar_active_bg, sidebar_active_text,
  primary_color, primary_mid_color, accent_color, accent_hover_color,
  bg_color, surface_color, topbar_bg, border_color, text_color, muted_color,
  table_head_bg, table_hover_bg, input_bg, display_order, is_active
) VALUES
(
  'midnight-indigo', 'Midnight Indigo', 'Default Aarogyam clinical console theme', 'LIGHT',
  '#0F172A', '#CBD5E1', '#94A3B8', '#4E47B5', '#FFFFFF',
  '#2B248C', '#4E47B5', '#E53935', '#C62828',
  '#F1F5F9', '#FFFFFF', '#FFFFFF', '#E2E8F0', '#111827', '#5A6478',
  '#F8FAFC', '#FAFCFF', '#FFFFFF', 1, TRUE
),
(
  'emerald-clinical', 'Emerald Clinical', 'Clean diagnostic teal & emerald palette', 'LIGHT',
  '#062E2B', '#CCFBF1', '#5EEAD4', '#0F766E', '#FFFFFF',
  '#0B7A75', '#0D9488', '#D97706', '#B45309',
  '#F0FDFA', '#FFFFFF', '#FFFFFF', '#CCFBF1', '#0F172A', '#475569',
  '#F0FDFA', '#ECFDF5', '#FFFFFF', 2, TRUE
),
(
  'ocean-blue', 'Ocean Blue', 'Calm hospital sky & sapphire workspace', 'LIGHT',
  '#0C2340', '#DBEAFE', '#93C5FD', '#2563EB', '#FFFFFF',
  '#1D4ED8', '#2563EB', '#DC2626', '#B91C1C',
  '#EFF6FF', '#FFFFFF', '#FFFFFF', '#DBEAFE', '#0F172A', '#475569',
  '#F0F7FF', '#EFF6FF', '#FFFFFF', 3, TRUE
),
(
  'royal-plum', 'Royal Plum', 'Executive violet & rose contrast theme', 'LIGHT',
  '#2E1065', '#EDE9FE', '#C4B5FD', '#7C3AED', '#FFFFFF',
  '#5B21B6', '#7C3AED', '#E11D48', '#BE123C',
  '#F5F3FF', '#FFFFFF', '#FFFFFF', '#DDD6FE', '#1E1B4B', '#5B5675',
  '#F5F3FF', '#FAF5FF', '#FFFFFF', 4, TRUE
),
(
  'warm-slate', 'Warm Amber', 'Soft stone surfaces with warm amber highlights', 'LIGHT',
  '#292524', '#F5F5F4', '#D6D3D1', '#D97706', '#FFFFFF',
  '#B45309', '#D97706', '#DC2626', '#B91C1C',
  '#FAFAF9', '#FFFFFF', '#FFFFFF', '#E7E5E4', '#1C1917', '#57534E',
  '#F5F5F4', '#FFFBEB', '#FFFFFF', 5, TRUE
),
(
  'dark-obsidian', 'Dark Obsidian', 'Low-glare dark mode for night-shift operations', 'DARK',
  '#090D16', '#CBD5E1', '#64748B', '#6366F1', '#FFFFFF',
  '#818CF8', '#6366F1', '#F43F5E', '#E11D48',
  '#0F172A', '#1E293B', '#111827', '#334155', '#F1F5F9', '#94A3B8',
  '#162032', '#263348', '#0F172A', 6, TRUE
)
ON CONFLICT (theme_code) DO UPDATE SET
  theme_name = EXCLUDED.theme_name,
  description = EXCLUDED.description,
  mode = EXCLUDED.mode,
  sidebar_bg = EXCLUDED.sidebar_bg,
  sidebar_text = EXCLUDED.sidebar_text,
  sidebar_muted = EXCLUDED.sidebar_muted,
  sidebar_active_bg = EXCLUDED.sidebar_active_bg,
  sidebar_active_text = EXCLUDED.sidebar_active_text,
  primary_color = EXCLUDED.primary_color,
  primary_mid_color = EXCLUDED.primary_mid_color,
  accent_color = EXCLUDED.accent_color,
  accent_hover_color = EXCLUDED.accent_hover_color,
  bg_color = EXCLUDED.bg_color,
  surface_color = EXCLUDED.surface_color,
  topbar_bg = EXCLUDED.topbar_bg,
  border_color = EXCLUDED.border_color,
  text_color = EXCLUDED.text_color,
  muted_color = EXCLUDED.muted_color,
  table_head_bg = EXCLUDED.table_head_bg,
  table_hover_bg = EXCLUDED.table_hover_bg,
  input_bg = EXCLUDED.input_bg,
  display_order = EXCLUDED.display_order,
  is_active = EXCLUDED.is_active;

--changeset aarogyam:022-alter-admin-user-profile-and-security
ALTER TABLE admin.admin_user
  ADD COLUMN IF NOT EXISTS preferred_theme VARCHAR(40) NOT NULL DEFAULT 'midnight-indigo',
  ADD COLUMN IF NOT EXISTS avatar_color VARCHAR(20) NOT NULL DEFAULT '#4E47B5',
  ADD COLUMN IF NOT EXISTS job_title VARCHAR(100),
  ADD COLUMN IF NOT EXISTS bio VARCHAR(400),
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP;

--changeset aarogyam:022-create-staff-notification-table
CREATE TABLE IF NOT EXISTS admin.staff_notification (
  id BIGSERIAL PRIMARY KEY,
  recipient_user_id BIGINT NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'SYSTEM',
  severity VARCHAR(20) NOT NULL DEFAULT 'INFO',
  title VARCHAR(160) NOT NULL,
  message VARCHAR(600) NOT NULL,
  entity_type VARCHAR(60),
  entity_id VARCHAR(80),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_notif_recipient_created
  ON admin.staff_notification (recipient_user_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_staff_notif_recipient_unread
  ON admin.staff_notification (recipient_user_id)
  WHERE is_read = FALSE;

CREATE INDEX IF NOT EXISTS idx_activity_log_actor_created
  ON admin.activity_log (actor_user_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_ui_theme_active_order
  ON admin.ui_theme (display_order, theme_code)
  WHERE is_active = TRUE;

--changeset aarogyam:022-seed-welcome-staff-notifications
INSERT INTO admin.staff_notification (recipient_user_id, category, severity, title, message, entity_type, entity_id, is_read)
SELECT u.id, 'SYSTEM', 'INFO',
       'Welcome to your personalized Aarogyam Console',
       'You can now pick your personal workspace theme, update your profile, and manage notifications directly from the top bar or My Profile page.',
       'PROFILE', CAST(u.id AS VARCHAR), FALSE
FROM admin.admin_user u
WHERE NOT EXISTS (
  SELECT 1 FROM admin.staff_notification n WHERE n.recipient_user_id = u.id
);
