--liquibase formatted sql

--changeset aarogyam:002-cms-site-setting
CREATE TABLE IF NOT EXISTS cms.site_setting (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value VARCHAR(600) NOT NULL,
  description VARCHAR(255)
);

--changeset aarogyam:002-cms-nav-link
CREATE TABLE IF NOT EXISTS cms.nav_link (
  id BIGSERIAL PRIMARY KEY,
  location VARCHAR(30) NOT NULL,
  label VARCHAR(80) NOT NULL,
  route_path VARCHAR(120) NOT NULL,
  query_params VARCHAR(120),
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:002-cms-home-section
CREATE TABLE IF NOT EXISTS cms.home_section (
  id BIGSERIAL PRIMARY KEY,
  section_key VARCHAR(50) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  subtitle VARCHAR(350),
  cta_label VARCHAR(80),
  cta_route VARCHAR(120),
  cta_query VARCHAR(120),
  theme_variant VARCHAR(40) DEFAULT 'default',
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:002-cms-hero-offer-slide
CREATE TABLE IF NOT EXISTS cms.hero_offer_slide (
  id BIGSERIAL PRIMARY KEY,
  badge_primary VARCHAR(120),
  badge_secondary VARCHAR(120),
  badge_secondary_style VARCHAR(30) DEFAULT 'gold',
  title VARCHAR(200) NOT NULL,
  subtitle VARCHAR(500) NOT NULL,
  theme_class VARCHAR(40) NOT NULL DEFAULT 'slide-theme-0',
  cta_label VARCHAR(80),
  cta_route VARCHAR(120),
  cta_query VARCHAR(120),
  chip_tags VARCHAR(500),
  trust_items VARCHAR(500),
  show_featured_packages BOOLEAN NOT NULL DEFAULT FALSE,
  package_category_filter VARCHAR(60),
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:002-cms-trust-metric
CREATE TABLE IF NOT EXISTS cms.trust_metric (
  id BIGSERIAL PRIMARY KEY,
  section_group VARCHAR(40) NOT NULL,
  metric_value VARCHAR(50) NOT NULL,
  metric_title VARCHAR(120) NOT NULL,
  description VARCHAR(300),
  icon VARCHAR(20),
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:002-cms-workflow-step
CREATE TABLE IF NOT EXISTS cms.workflow_step (
  id BIGSERIAL PRIMARY KEY,
  step_label VARCHAR(30) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(300) NOT NULL,
  icon VARCHAR(20) NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:002-cms-advantage-item
CREATE TABLE IF NOT EXISTS cms.advantage_item (
  id BIGSERIAL PRIMARY KEY,
  code_number VARCHAR(10) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(400) NOT NULL,
  icon VARCHAR(20) NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:002-cms-faq-item
CREATE TABLE IF NOT EXISTS cms.faq_item (
  id BIGSERIAL PRIMARY KEY,
  question VARCHAR(250) NOT NULL,
  answer VARCHAR(800) NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:002-cms-partner-model
CREATE TABLE IF NOT EXISTS cms.partner_model (
  id BIGSERIAL PRIMARY KEY,
  badge_label VARCHAR(40) NOT NULL,
  badge_style VARCHAR(30) NOT NULL DEFAULT 'badge-indigo',
  title VARCHAR(120) NOT NULL,
  description VARCHAR(400) NOT NULL,
  highlights VARCHAR(500) NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:002-cms-serviceable-city
CREATE TABLE IF NOT EXISTS cms.serviceable_city (
  id BIGSERIAL PRIMARY KEY,
  city_name VARCHAR(80) NOT NULL,
  pincode VARCHAR(10) NOT NULL,
  region_name VARCHAR(120) NOT NULL,
  earliest_slot VARCHAR(80) NOT NULL,
  free_home_collection BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

--changeset aarogyam:002-cms-collection-slot
CREATE TABLE IF NOT EXISTS cms.collection_slot (
  id BIGSERIAL PRIMARY KEY,
  slot_value VARCHAR(50) NOT NULL,
  slot_label VARCHAR(80) NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);
