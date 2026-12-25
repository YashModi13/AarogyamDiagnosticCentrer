--liquibase formatted sql

--changeset aarogyam:030-keep-only-free-and-brevo-providers
UPDATE cms.lookup_option
SET is_active = FALSE
WHERE lookup_group = 'WA_PROVIDER'
  AND option_code IN ('META_CLOUD_API', 'CUSTOM_WEBHOOK');

UPDATE cms.lookup_option
SET is_active = FALSE
WHERE lookup_group = 'SMS_PROVIDER'
  AND option_code IN ('FAST2SMS', 'CUSTOM_WEBHOOK');

UPDATE cms.lookup_option
SET option_label = 'Brevo WhatsApp API (Free Key · HTTPS 443)', display_order = 2
WHERE lookup_group = 'WA_PROVIDER' AND option_code = 'BREVO_WHATSAPP';

UPDATE cms.lookup_option
SET option_label = 'Brevo SMS API (Free Key · HTTPS 443)', display_order = 2
WHERE lookup_group = 'SMS_PROVIDER' AND option_code = 'BREVO_SMS';

UPDATE cms.lookup_option
SET option_label = 'Android SIM Gateway (Free Unlimited SIM)', display_order = 3
WHERE lookup_group = 'SMS_PROVIDER' AND option_code = 'ANDROID_SMS_GATEWAY';

UPDATE cms.lookup_option
SET option_label = 'Not Connected'
WHERE lookup_group IN ('WA_PROVIDER', 'SMS_PROVIDER') AND option_code = 'NONE';

UPDATE admin.messaging_config
SET whatsapp_provider = 'NONE'
WHERE whatsapp_provider IN ('META_CLOUD_API', 'CUSTOM_WEBHOOK');

UPDATE admin.messaging_config
SET sms_provider = 'NONE'
WHERE sms_provider IN ('FAST2SMS', 'CUSTOM_WEBHOOK');
