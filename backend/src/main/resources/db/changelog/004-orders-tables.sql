--liquibase formatted sql

--changeset aarogyam:004-orders-booking
CREATE TABLE IF NOT EXISTS orders.booking (
  id BIGSERIAL PRIMARY KEY,
  patient_name VARCHAR(120) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  email VARCHAR(150),
  address VARCHAR(300),
  pincode VARCHAR(10),
  item_type VARCHAR(10) NOT NULL,
  item_id BIGINT NOT NULL,
  preferred_date DATE NOT NULL,
  time_slot VARCHAR(40),
  home_collection BOOLEAN NOT NULL DEFAULT TRUE,
  items_summary VARCHAR(1000),
  total_amount NUMERIC(10,2),
  discount_amount NUMERIC(10,2) DEFAULT 0,
  promo_code VARCHAR(40),
  patient_count INT NOT NULL DEFAULT 1,
  payment_mode VARCHAR(40) NOT NULL DEFAULT 'PAY_ON_COLLECTION',
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

--changeset aarogyam:004-orders-prescription-request
CREATE TABLE IF NOT EXISTS orders.prescription_request (
  id BIGSERIAL PRIMARY KEY,
  patient_name VARCHAR(120) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  email VARCHAR(150),
  pincode VARCHAR(10) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  content_type VARCHAR(120),
  file_size BIGINT NOT NULL DEFAULT 0,
  file_data BYTEA,
  notes VARCHAR(500),
  status VARCHAR(30) NOT NULL DEFAULT 'RECEIVED',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

--changeset aarogyam:004-orders-inquiry
CREATE TABLE IF NOT EXISTS orders.inquiry (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  email VARCHAR(150),
  city VARCHAR(100),
  inquiry_type VARCHAR(30) NOT NULL DEFAULT 'CONTACT',
  message VARCHAR(1000),
  status VARCHAR(30) NOT NULL DEFAULT 'NEW',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
