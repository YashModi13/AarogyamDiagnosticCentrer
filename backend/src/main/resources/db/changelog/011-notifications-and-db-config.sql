--liquibase formatted sql

--changeset aarogyam:011-create-pincode-zone-table
CREATE TABLE IF NOT EXISTS cms.pincode_zone (
  prefix_digit CHAR(1) PRIMARY KEY,
  city_label VARCHAR(80) NOT NULL,
  region_name VARCHAR(120) NOT NULL,
  earliest_slot VARCHAR(80) NOT NULL,
  free_home_collection BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO cms.pincode_zone (prefix_digit, city_label, region_name, earliest_slot, free_home_collection, is_active) VALUES
('1', 'Delhi NCR', 'Delhi NCR / North Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, TRUE),
('2', 'Lucknow', 'Lucknow / Jaipur / UP-Raj Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, TRUE),
('3', 'Patan', 'Patan / North Gujarat Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, TRUE),
('4', 'Mumbai', 'Mumbai / Pune / Maharashtra Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, TRUE),
('5', 'Bengaluru', 'Hyderabad / Bengaluru / South Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, TRUE),
('6', 'Chennai', 'Chennai / Kochi / South Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, TRUE),
('7', 'Kolkata', 'Kolkata / Bhubaneswar / East Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, TRUE),
('8', 'Patna', 'Patna / Ranchi / East Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, TRUE),
('9', 'Express Zone', 'Pan-India Express Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, TRUE)
ON CONFLICT (prefix_digit) DO NOTHING;

--changeset aarogyam:011-create-lookup-option-table
CREATE TABLE IF NOT EXISTS cms.lookup_option (
  id BIGSERIAL PRIMARY KEY,
  lookup_group VARCHAR(50) NOT NULL,
  option_code VARCHAR(60) NOT NULL,
  option_label VARCHAR(150) NOT NULL,
  extra_value VARCHAR(400),
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (lookup_group, option_code)
);

INSERT INTO cms.lookup_option (lookup_group, option_code, option_label, extra_value, display_order, is_active) VALUES
('BOOKING_STATUS', 'PENDING', 'Pending Confirmation', 'Booking #{bookingId} received for {patientName} ({items}). Our team will confirm your {slot} slot shortly.', 1, TRUE),
('BOOKING_STATUS', 'CONFIRMED', 'Slot Confirmed', 'Booking #{bookingId} confirmed! Phlebotomist will visit on {date} ({slot}).', 2, TRUE),
('BOOKING_STATUS', 'SAMPLE_COLLECTED', 'Sample Collected', 'Sample collected for Booking #{bookingId} ({patientName}). Sent to our NABL lab for processing.', 3, TRUE),
('BOOKING_STATUS', 'PROCESSING', 'Lab Processing', 'Your samples for Booking #{bookingId} are under automated analysis at Aarogyam Lab.', 4, TRUE),
('BOOKING_STATUS', 'REPORT_READY', 'Report Ready', 'Good news! Digital NABL report for Booking #{bookingId} ({patientName}) is now READY.', 5, TRUE),
('BOOKING_STATUS', 'CANCELLED', 'Cancelled', 'Booking #{bookingId} for {patientName} has been cancelled. Contact {phone} for assistance.', 6, TRUE),
('PAYMENT_MODE', 'PAY_ON_COLLECTION', 'Book Now, Pay Later (UPI / Cash / Card at Home)', 'DEFAULT', 1, TRUE),
('PAYMENT_MODE', 'UPI_ON_ARRIVAL', 'UPI QR at Sample Collection', NULL, 2, TRUE),
('PATIENT_COUNT', '1', '1 Patient', 'DEFAULT', 1, TRUE),
('PATIENT_COUNT', '2', '2 Patients (Family / Couple)', NULL, 2, TRUE),
('PATIENT_COUNT', '3', '3 Patients', NULL, 3, TRUE),
('PATIENT_COUNT', '4', '4 Patients', NULL, 4, TRUE),
('PATIENT_COUNT', '5', '5 Patients', NULL, 5, TRUE),
('STAFF_ROLE', 'PHLEBOTOMIST', 'Phlebotomist (Collection)', 'pill-amber', 1, TRUE),
('STAFF_ROLE', 'LAB_TECHNICIAN', 'Lab Technician', 'pill-green', 2, TRUE),
('STAFF_ROLE', 'PATHOLOGIST', 'Pathologist (MD)', 'pill-gray', 3, TRUE),
('STAFF_ROLE', 'ADMIN', 'Centre Admin', 'pill-blue', 4, TRUE),
('STAFF_ROLE', 'SUPER_ADMIN', 'Super Admin', 'pill-red', 5, TRUE),
('INQUIRY_STATUS', 'NEW', 'New', 'pill-red', 1, TRUE),
('INQUIRY_STATUS', 'CONTACTED', 'Contacted', 'pill-amber', 2, TRUE),
('INQUIRY_STATUS', 'CONVERTED', 'Converted', 'pill-green', 3, TRUE),
('INQUIRY_STATUS', 'CLOSED', 'Closed', 'pill-gray', 4, TRUE),
('RX_STATUS', 'RECEIVED', 'Received', 'pill-blue', 1, TRUE),
('RX_STATUS', 'REVIEWED', 'Reviewed', 'pill-amber', 2, TRUE),
('RX_STATUS', 'BOOKING_CREATED', 'Booking Created', 'pill-green', 3, TRUE),
('RX_STATUS', 'CLOSED', 'Closed', 'pill-gray', 4, TRUE)
ON CONFLICT (lookup_group, option_code) DO NOTHING;

--changeset aarogyam:011-create-customer-notification-table
CREATE TABLE IF NOT EXISTS orders.customer_notification (
  id BIGSERIAL PRIMARY KEY,
  booking_id BIGINT NOT NULL,
  phone VARCHAR(15) NOT NULL,
  patient_name VARCHAR(120) NOT NULL,
  status VARCHAR(30) NOT NULL,
  title VARCHAR(150) NOT NULL,
  message VARCHAR(600) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

--changeset aarogyam:011-seed-existing-booking-notifications
INSERT INTO orders.customer_notification (booking_id, phone, patient_name, status, title, message, is_read, created_at)
SELECT b.id, b.phone, b.patient_name, b.status,
       'Booking #' || b.id || ' - ' || b.status,
       'Booking #' || b.id || ' received for ' || b.patient_name || ' (' || COALESCE(b.items_summary, 'Health Checkup') || '). Slot: ' || b.preferred_date || ' ' || COALESCE(b.time_slot, ''),
       FALSE, b.created_at
FROM orders.booking b
WHERE NOT EXISTS (SELECT 1 FROM orders.customer_notification n WHERE n.booking_id = b.id);
