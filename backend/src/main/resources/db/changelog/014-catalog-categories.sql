--liquibase formatted sql

--changeset aarogyam:014-create-catalog-category-table
CREATE TABLE IF NOT EXISTS catalog.catalog_category (
  id BIGSERIAL PRIMARY KEY,
  category_type VARCHAR(20) NOT NULL,
  code VARCHAR(60) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  description VARCHAR(255),
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (category_type, code)
);

--changeset aarogyam:014-seed-catalog-categories
INSERT INTO catalog.catalog_category (category_type, code, display_name, description, display_order, is_active) VALUES
('PACKAGE', 'AAROGYAM', 'Aarogyam Core Profiles', 'Flagship full-body preventive checkups', 1, TRUE),
('PACKAGE', 'WELLNESS', 'Specialized Wellness', 'Targeted vitamin, heart & organ wellness panels', 2, TRUE),
('PACKAGE', 'COUPLE', 'Couple & Family 1+1', 'Combo screening for couples and families', 3, TRUE),
('PACKAGE', 'SENIOR', 'Senior Citizen Care', 'Comprehensive elderly screening profiles', 4, TRUE),
('PACKAGE', 'WOMEN', 'Women Wellness', 'Hormonal, iron & preventive care for women', 5, TRUE)
ON CONFLICT (category_type, code) DO NOTHING;

INSERT INTO catalog.catalog_category (category_type, code, display_name, description, display_order, is_active)
SELECT 'PACKAGE', p.category, INITCAP(LOWER(p.category)), 'Health package category', 50, TRUE
FROM (SELECT DISTINCT category FROM catalog.health_package WHERE category IS NOT NULL AND TRIM(category) <> '') p
ON CONFLICT (category_type, code) DO NOTHING;

INSERT INTO catalog.catalog_category (category_type, code, display_name, description, display_order, is_active)
SELECT 'TEST', t.category, t.category, 'Individual lab test category', ROW_NUMBER() OVER (ORDER BY t.category), TRUE
FROM (SELECT DISTINCT category FROM catalog.lab_test WHERE category IS NOT NULL AND TRIM(category) <> '') t
ON CONFLICT (category_type, code) DO NOTHING;
