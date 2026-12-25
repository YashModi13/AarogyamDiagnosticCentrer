--liquibase formatted sql

--changeset aarogyam:025-create-message-dispatch-log
CREATE TABLE IF NOT EXISTS admin.message_dispatch_log (
  id BIGSERIAL PRIMARY KEY,
  channel VARCHAR(20) NOT NULL,
  provider VARCHAR(40) NOT NULL,
  category VARCHAR(40) NOT NULL,
  recipient VARCHAR(180) NOT NULL,
  recipient_name VARCHAR(160),
  subject VARCHAR(255),
  message_body TEXT NOT NULL,
  status VARCHAR(25) NOT NULL,
  error_detail TEXT,
  provider_response VARCHAR(400),
  entity_type VARCHAR(40),
  entity_id VARCHAR(64),
  triggered_by VARCHAR(120),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mdl_created_at ON admin.message_dispatch_log (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_mdl_channel_status ON admin.message_dispatch_log (channel, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mdl_category ON admin.message_dispatch_log (category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mdl_recipient ON admin.message_dispatch_log (LOWER(recipient));

--changeset aarogyam:025-seed-brevo-provider-lookups
INSERT INTO cms.lookup_option (lookup_group, option_code, option_label, extra_value, display_order, is_active) VALUES
('WA_PROVIDER', 'BREVO_WHATSAPP', 'Brevo Transactional WhatsApp API (HTTPS 443)', 'BREVO', 4, TRUE),
('SMS_PROVIDER', 'BREVO_SMS', 'Brevo Transactional SMS API (HTTPS 443)', 'BREVO', 5, TRUE)
ON CONFLICT (lookup_group, option_code) DO NOTHING;
