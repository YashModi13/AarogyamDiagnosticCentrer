--liquibase formatted sql

--changeset aarogyam:013-create-messaging-config-table
CREATE TABLE IF NOT EXISTS admin.messaging_config (
  id BIGINT PRIMARY KEY DEFAULT 1,
  business_phone VARCHAR(20) NOT NULL DEFAULT '916353176471',
  business_label VARCHAR(120) NOT NULL DEFAULT 'Aarogyam Diagnostic Centre (Patan)',
  auto_send_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_provider VARCHAR(40) NOT NULL DEFAULT 'NONE',
  whatsapp_phone_number_id VARCHAR(100),
  whatsapp_api_token VARCHAR(500),
  whatsapp_template_name VARCHAR(100),
  whatsapp_template_lang VARCHAR(20) NOT NULL DEFAULT 'en',
  whatsapp_webhook_url VARCHAR(400),
  sms_provider VARCHAR(40) NOT NULL DEFAULT 'NONE',
  sms_gateway_url VARCHAR(400),
  sms_gateway_token VARCHAR(500),
  sms_sender_id VARCHAR(30),
  updated_by VARCHAR(100),
  updated_at TIMESTAMP
);

INSERT INTO admin.messaging_config (id, business_phone, business_label, auto_send_enabled, whatsapp_provider, whatsapp_template_lang, sms_provider)
VALUES (1, '916353176471', 'Aarogyam Diagnostic Centre (Patan)', TRUE, 'NONE', 'en', 'NONE')
ON CONFLICT (id) DO NOTHING;

--changeset aarogyam:013-add-auto-delivery-state-columns
ALTER TABLE orders.booking
  ADD COLUMN IF NOT EXISTS whatsapp_delivery_state VARCHAR(40) NOT NULL DEFAULT 'NOT_CONFIGURED',
  ADD COLUMN IF NOT EXISTS whatsapp_error VARCHAR(400),
  ADD COLUMN IF NOT EXISTS sms_delivery_state VARCHAR(40) NOT NULL DEFAULT 'NOT_CONFIGURED',
  ADD COLUMN IF NOT EXISTS sms_error VARCHAR(400);

ALTER TABLE orders.customer_notification
  ADD COLUMN IF NOT EXISTS whatsapp_delivery_state VARCHAR(40) NOT NULL DEFAULT 'NOT_CONFIGURED',
  ADD COLUMN IF NOT EXISTS whatsapp_error VARCHAR(400),
  ADD COLUMN IF NOT EXISTS sms_delivery_state VARCHAR(40) NOT NULL DEFAULT 'NOT_CONFIGURED',
  ADD COLUMN IF NOT EXISTS sms_error VARCHAR(400);

--changeset aarogyam:013-seed-gateway-provider-lookups
INSERT INTO cms.lookup_option (lookup_group, option_code, option_label, extra_value, display_order, is_active) VALUES
('WA_PROVIDER', 'NONE', 'Not Connected (Setup Required for Auto-Send)', 'NONE', 1, TRUE),
('WA_PROVIDER', 'META_CLOUD_API', 'Meta WhatsApp Cloud API (Official Business Number)', 'META', 2, TRUE),
('WA_PROVIDER', 'CUSTOM_WEBHOOK', 'Business WhatsApp Bridge / Webhook (Ultramsg / WATI / QR Bridge)', 'WEBHOOK', 3, TRUE),
('SMS_PROVIDER', 'NONE', 'Not Connected (Setup Required for Auto-Send)', 'NONE', 1, TRUE),
('SMS_PROVIDER', 'ANDROID_SMS_GATEWAY', 'Business Android SIM Gateway App (Free Unlimited SIM Plan)', 'ANDROID', 2, TRUE),
('SMS_PROVIDER', 'FAST2SMS', 'Fast2SMS (India DLT / Quick SMS API)', 'FAST2SMS', 3, TRUE),
('SMS_PROVIDER', 'CUSTOM_WEBHOOK', 'Custom SMS HTTP Webhook', 'WEBHOOK', 4, TRUE)
ON CONFLICT (lookup_group, option_code) DO NOTHING;
