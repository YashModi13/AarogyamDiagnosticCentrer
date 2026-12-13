--liquibase formatted sql

--changeset aarogyam:008-update-default-location-patan
UPDATE cms.site_setting SET setting_value = 'Patan' WHERE setting_key = 'defaultCity';
UPDATE cms.site_setting SET setting_value = '384265' WHERE setting_key = 'defaultPincode';
UPDATE cms.site_setting SET setting_value = 'Aarogyam Health Square, Near Station Road, Patan – 384265, Gujarat' WHERE setting_key = 'centralLabAddress';

--changeset aarogyam:008-add-patan-serviceable-city
UPDATE cms.serviceable_city SET display_order = display_order + 1;
INSERT INTO cms.serviceable_city (city_name, pincode, region_name, earliest_slot, free_home_collection, display_order, is_active) VALUES
('Patan', '384265', 'Patan / North Gujarat Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, 1, TRUE);
