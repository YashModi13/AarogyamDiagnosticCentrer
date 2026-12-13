--liquibase formatted sql

--changeset aarogyam:009-update-full-address-and-contact
UPDATE cms.site_setting
SET setting_value = '1-G Urjita Avenue, Bhagvati Nagar, Near Patan Bus Port, Patan, Gujarat - 384265.'
WHERE setting_key = 'centralLabAddress';

UPDATE cms.site_setting
SET setting_value = '+91 6353 176 471'
WHERE setting_key = 'phoneDisplay';

UPDATE cms.site_setting
SET setting_value = '+916353176471'
WHERE setting_key = 'phoneHref';

UPDATE cms.site_setting
SET setting_value = '916353176471'
WHERE setting_key = 'whatsappNumber';

INSERT INTO cms.site_setting (setting_key, setting_value, description) VALUES
('contactPerson', 'Arpit Modi', 'Primary centre contact person')
ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value;
