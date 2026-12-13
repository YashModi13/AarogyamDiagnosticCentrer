--liquibase formatted sql

--changeset aarogyam:016-add-hero-poster-image-columns
ALTER TABLE cms.hero_offer_slide
  ADD COLUMN IF NOT EXISTS poster_mode VARCHAR(30) NOT NULL DEFAULT 'TEXT_GRADIENT',
  ADD COLUMN IF NOT EXISTS image_url VARCHAR(500),
  ADD COLUMN IF NOT EXISTS image_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS image_content_type VARCHAR(100),
  ADD COLUMN IF NOT EXISTS image_data BYTEA;

INSERT INTO cms.lookup_option (lookup_group, option_code, option_label, extra_value, display_order, is_active) VALUES
('HERO_POSTER_MODE', 'TEXT_GRADIENT', 'Gradient Card + Text & Mini Packages', 'TEXT', 1, TRUE),
('HERO_POSTER_MODE', 'IMAGE_OVERLAY', 'Poster Image Background + Text Overlay', 'OVERLAY', 2, TRUE),
('HERO_POSTER_MODE', 'FULL_POSTER', 'Full Uploaded Poster / Banner Image', 'POSTER', 3, TRUE)
ON CONFLICT (lookup_group, option_code) DO NOTHING;
