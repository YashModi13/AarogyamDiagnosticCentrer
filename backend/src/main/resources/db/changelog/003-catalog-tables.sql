--liquibase formatted sql

--changeset aarogyam:003-catalog-lab-test
CREATE TABLE IF NOT EXISTS catalog.lab_test (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description VARCHAR(400),
  price NUMERIC(10,2) NOT NULL,
  fasting_required BOOLEAN NOT NULL DEFAULT FALSE,
  report_time VARCHAR(40),
  sample_type VARCHAR(60) DEFAULT 'Blood',
  popular BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:003-catalog-health-package
CREATE TABLE IF NOT EXISTS catalog.health_package (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'AAROGYAM',
  description VARCHAR(400),
  parameters_count INT NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  mrp NUMERIC(10,2) NOT NULL,
  includes VARCHAR(600),
  fasting_required BOOLEAN NOT NULL DEFAULT TRUE,
  report_time VARCHAR(40) NOT NULL DEFAULT '24 Hours',
  popular BOOLEAN NOT NULL DEFAULT TRUE,
  ideal_for VARCHAR(120) DEFAULT 'All Adults',
  offer_badge VARCHAR(60),
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:003-catalog-promo-offer
CREATE TABLE IF NOT EXISTS catalog.promo_offer (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  title VARCHAR(150) NOT NULL,
  description VARCHAR(350) NOT NULL,
  discount_percent INT NOT NULL DEFAULT 0,
  max_discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  min_order_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  badge_text VARCHAR(60) NOT NULL,
  valid_until DATE,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);
