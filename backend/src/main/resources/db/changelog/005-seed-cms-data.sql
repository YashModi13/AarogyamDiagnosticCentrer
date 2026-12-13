--liquibase formatted sql

--changeset aarogyam:005-seed-site-settings
INSERT INTO cms.site_setting (setting_key, setting_value, description) VALUES
('brandName', 'AAROGYAM', 'Primary brand mark'),
('brandSub', 'DIAGNOSTIC CENTRE', 'Secondary brand label'),
('brandTagline', 'NABL Accredited • Tests You Can Trust', 'Header tagline'),
('phoneDisplay', '+91 98718 57858', 'Formatted helpline number'),
('phoneHref', '+919871857858', 'Tel link number'),
('whatsappNumber', '919871857858', 'WhatsApp chat number'),
('email', 'care@aarogyamdiagnostics.in', 'Support email address'),
('homeTimings', '6:00 AM – 8:00 PM (All Days)', 'Home collection timings'),
('walkinTimings', '6:30 AM – 8:30 PM', 'Walk-in lab timings'),
('centralLabName', 'Aarogyam Central Automated Lab', 'Central lab title'),
('centralLabAddress', '3rd Floor, Aarogyam Health Square, Opp. Municipal Medical Complex, Navrangpura, Ahmedabad – 380009, Gujarat', 'Central lab address'),
('accreditationPills', 'NABL ISO 15189|CAP Aligned|Barcoded Vials', 'Pipe-separated footer pills'),
('footerDescription', 'Automated preventive & chronic care pathology laboratory offering 100% NABL-accredited diagnostics with free doorstep sample collection.', 'Footer brand bio'),
('defaultCity', 'Ahmedabad', 'Default city label'),
('defaultPincode', '380001', 'Default serviceable pincode'),
('usdRate', '84', 'INR per 1 USD conversion rate'),
('ctaEyebrow', 'Health Check? No Sweat!', 'Bottom banner eyebrow'),
('ctaTitle', 'Skip the waiting room; Test from Home!', 'Bottom banner headline'),
('ctaSubtitle', 'Free doorstep sample collection starting at 6:00 AM daily. Book now & pay after collection.', 'Bottom banner subtitle'),
('ctaPrimaryLabel', 'Book Test Now', 'Bottom banner primary CTA'),
('ctaPrimaryRoute', '/book', 'Bottom banner primary route'),
('ctaSecondaryLabel', 'Track My Report', 'Bottom banner secondary CTA'),
('ctaSecondaryRoute', '/reports', 'Bottom banner secondary route'),
('copyrightText', 'Aarogyam Diagnostic Centre. All rights reserved. Reports are for clinical correlation by your doctor.', 'Footer copyright text')
ON CONFLICT (setting_key) DO NOTHING;

--changeset aarogyam:005-seed-nav-links
INSERT INTO cms.nav_link (location, label, route_path, query_params, display_order, is_active) VALUES
('HEADER', 'Home', '/', NULL, 1, TRUE),
('HEADER', 'Health Packages', '/packages', NULL, 2, TRUE),
('HEADER', 'Lab Tests', '/tests', NULL, 3, TRUE),
('HEADER', 'Book Home Collection', '/book', NULL, 4, TRUE),
('HEADER', 'Track Reports', '/reports', NULL, 5, TRUE),
('HEADER', 'Partner With Us', '/partners', NULL, 6, TRUE),
('HEADER', 'Contact & FAQs', '/contact', NULL, 7, TRUE),
('FOOTER_QUICK', 'Home', '/', NULL, 1, TRUE),
('FOOTER_QUICK', 'Aarogyam Health Packages', '/packages', NULL, 2, TRUE),
('FOOTER_QUICK', 'Individual Blood Tests', '/tests', NULL, 3, TRUE),
('FOOTER_QUICK', 'Book Home Collection', '/book', NULL, 4, TRUE),
('FOOTER_QUICK', 'Track Booking & Reports', '/reports', NULL, 5, TRUE),
('FOOTER_QUICK', 'Contact & FAQs', '/contact', NULL, 6, TRUE),
('FOOTER_NETWORK', 'Aarogyam Flagship Profiles', '/packages', 'category=AAROGYAM', 1, TRUE),
('FOOTER_NETWORK', 'Aarogyam Couple 1+1 Offers', '/packages', 'category=COUPLE', 2, TRUE),
('FOOTER_NETWORK', 'Senior Citizen Care', '/packages', 'category=SENIOR', 3, TRUE),
('FOOTER_NETWORK', 'Thyroid, Diabetes & Vitamins', '/packages', 'category=WELLNESS', 4, TRUE),
('FOOTER_NETWORK', 'Franchise & Collection Partner', '/partners', NULL, 5, TRUE),
('FOOTER_NETWORK', 'Corporate Health Camps', '/partners', NULL, 6, TRUE);

--changeset aarogyam:005-seed-home-sections
INSERT INTO cms.home_section (section_key, title, subtitle, cta_label, cta_route, cta_query, theme_variant, display_order, is_active) VALUES
('WHY_CHOOSE', 'Why Choose Aarogyam?', NULL, NULL, NULL, NULL, 'white', 1, TRUE),
('PROMO_OFFERS', 'Exclusive Diagnostic Offers & Coupons', 'Apply active offer codes directly in your Cart or Booking checkout for instant savings.', 'Book with Offer →', '/book', NULL, 'tint', 2, TRUE),
('FLAGSHIP_PACKAGES', 'Aarogyam Health Packages', 'Compare full-body preventive profiles and choose your best fit • * means fasting required', 'View all →', '/packages', NULL, 'white', 3, TRUE),
('WELLNESS_PROFILES', 'Specialized Wellness Profiles', 'Targeted disorder screening for Thyroid, Diabetes, Vitamins, PCOD, Arthritis & Fever', 'View all →', '/packages', 'category=WELLNESS', 'tint', 4, TRUE),
('LAB_TESTS', 'Popular Individual Lab Tests', 'Frequently booked diagnostic tests • Barcoded sample collection at home', 'View all tests →', '/tests', NULL, 'white', 5, TRUE),
('HOW_IT_WORKS', 'How It Works', 'Get your lab tests done in 4 simple steps without stepping out of your home.', NULL, NULL, NULL, 'tint', 6, TRUE),
('ADVANTAGES', 'The Aarogyam Advantages', 'Built for precision, speed, and affordability in preventive & chronic care diagnostics.', NULL, NULL, NULL, 'white', 7, TRUE),
('INFRASTRUCTURE', 'Lab Infrastructure & Quality Assurance', 'Advanced automated pathology infrastructure serving patients, doctors, and partners.', 'Join as Partner ↗', '/partners', NULL, 'infra', 8, TRUE),
('FAQS', 'Frequently Asked Questions', 'Everything you need to know about home sample collection, fasting, and reports.', NULL, NULL, NULL, 'white', 9, TRUE),
('BOTTOM_CTA', 'Skip the waiting room; Test from Home!', 'Free doorstep sample collection starting at 6:00 AM daily. Book now & pay after collection.', 'Book Test Now', '/book', NULL, 'dark', 10, TRUE)
ON CONFLICT (section_key) DO NOTHING;

--changeset aarogyam:005-seed-hero-slides
INSERT INTO cms.hero_offer_slide (badge_primary, badge_secondary, badge_secondary_style, title, subtitle, theme_class, cta_label, cta_route, cta_query, chip_tags, trust_items, show_featured_packages, package_category_filter, display_order, is_active) VALUES
('Male • Female • Couples • Senior Citizens', '100% NABL Accredited', 'gold',
 'Smart People Choose Prevention at Every Stage of Life',
 'Book barcoded, automated full-body Aarogyam checkups with free doorstep sample collection and digital reports within 24 hours.',
 'slide-theme-0', NULL, NULL, NULL, NULL,
 '🏠 Free Home Collection|⏱ Reports in 24 Hrs|🔬 Barcoded Vials|💳 Book Now, Pay Later',
 TRUE, 'AAROGYAM', 1, TRUE),
('Chronic & Preventive Care Specialists', 'Save up to 50%', 'coral',
 'Advanced Wellness Profiles for Thyroid, Diabetes, Heart & Vitamins',
 '95% of tests processed on fully automated European & Japanese analyzers with dual-level clinical validation by MD Pathologists.',
 'slide-theme-1', 'Explore Wellness Profiles →', '/packages', 'category=WELLNESS',
 '❤️ Cardiac & Lipid|🦋 Thyroid & Hormones|🩸 HbA1c & Diabetes|☀️ Vitamin D & B12|🦴 Bone & Arthritis|🌿 Allergy & Immunity',
 NULL, FALSE, NULL, 2, TRUE),
('LIMITED TIME FAMILY OFFER', 'Free Home Service', 'gold',
 'Aarogyam Couple 1+1 & Senior Citizen Comprehensive Packages',
 'Protect your entire family with preventive screening for parents and couples — flat savings up to 55% off MRP.',
 'slide-theme-2', 'View Family & Couple Offers →', '/packages', 'category=COUPLE',
 NULL, NULL, TRUE, 'COUPLE', 3, TRUE);

--changeset aarogyam:005-seed-trust-metrics
INSERT INTO cms.trust_metric (section_group, metric_value, metric_title, description, icon, display_order, is_active) VALUES
('WHY_CHOOSE', '30+', 'Regional Processing Labs across major cities', NULL, NULL, 1, TRUE),
('WHY_CHOOSE', '100%', 'NABL Accredited & ISO 15189 Certified Labs', NULL, NULL, 2, TRUE),
('WHY_CHOOSE', 'Pan India', 'Free Home Sample Collection Service', NULL, NULL, 3, TRUE),
('WHY_CHOOSE', '1,200+', 'Comprehensive Test & Wellness Menu', NULL, NULL, 4, TRUE),
('WHY_CHOOSE', '9 / 10', 'Doctors Trust Aarogyam Diagnostic Reports', NULL, NULL, 5, TRUE),
('INFRASTRUCTURE', '25,000 Sq.Ft', 'Central Automated Reference Lab', 'High-throughput fully automated track systems processing tens of thousands of samples daily with zero manual handling.', '🏥', 1, TRUE),
('INFRASTRUCTURE', '100% NABL', 'ISO 15189 & CAP Aligned Quality', 'Every lab follows strict daily internal quality control (IQC) and external quality assurance (EQAS) before releasing reports.', '🏅', 2, TRUE),
('INFRASTRUCTURE', '1,200+', 'Comprehensive Test Menu', 'From routine CBC, Thyroid & HbA1c to specialized autoimmune, allergy, fertility, and genetic biomarkers.', '🔬', 3, TRUE),
('CTA_BANNER', '₹0', 'Home Visit Fee', NULL, NULL, 1, TRUE),
('CTA_BANNER', '24 Hrs', 'Digital Report', NULL, NULL, 2, TRUE),
('CTA_BANNER', '100%', 'NABL Quality', NULL, NULL, 3, TRUE);

--changeset aarogyam:005-seed-workflow-steps
INSERT INTO cms.workflow_step (step_label, title, description, icon, display_order, is_active) VALUES
('STEP 01', 'Search Test or Package', 'Enter your pincode and pick from 1,200+ blood tests or full-body Aarogyam profiles.', '🔍', 1, TRUE),
('STEP 02', 'Book Slot & Add Members', 'Choose your convenient morning or evening slot and add family members in under 60 seconds.', '📅', 2, TRUE),
('STEP 03', 'Free Home Collection', 'A trained, vaccinated phlebotomist collects barcoded samples safely at your doorstep.', '🏠', 3, TRUE),
('STEP 04', 'Digital NABL Reports', 'Receive MD-verified smart reports on WhatsApp, Email, and our tracking portal within 24 hours.', '📲', 4, TRUE);

--changeset aarogyam:005-seed-advantages
INSERT INTO cms.advantage_item (code_number, title, description, icon, display_order, is_active) VALUES
('01', 'Uncompromising Quality', 'Every sample uses tamper-proof barcoded vacutainers and undergoes dual-level quality control before doctor sign-off.', '🛡️', 1, TRUE),
('02', 'Automated Analyzers', 'Over 95% of tests are processed on fully automated European & Japanese analyzers eliminating human pipetting errors.', '⚙️', 2, TRUE),
('03', 'Fastest Turnaround', 'Temperature-controlled sample logistics ensure routine test reports are delivered digitally within 12–24 hours.', '⚡', 3, TRUE),
('04', 'Transparent & Affordable', 'High-volume centralized automation allows us to offer preventive packages up to 50% lower than standalone labs.', '💰', 4, TRUE),
('05', 'Preventive & Chronic Care Focus', 'Specialized wellness panels for Thyroid, Diabetes, Cardiac Risk, Vitamins, PCOD, Arthritis, and Allergy screening.', '🧬', 5, TRUE),
('06', 'Patient-First Home Collection', 'Book online in under a minute, pick your 2-hour doorstep slot from 6:00 AM, and pay only after sample collection.', '🏠', 6, TRUE);

--changeset aarogyam:005-seed-faqs
INSERT INTO cms.faq_item (question, answer, display_order, is_active) VALUES
('How can I book a blood test or Aarogyam health package?', 'You can book directly using the "Book Now, Pay Later!" widget above, add multiple tests/packages to your Cart, or upload your doctor’s prescription for an advisor callback.', 1, TRUE),
('Do I need a doctor’s prescription to book a preventive checkup?', 'No prescription is needed for preventive full-body health packages or routine tests like CBC, Thyroid, Lipid Profile, HbA1c, and Vitamin checks.', 2, TRUE),
('Is home sample collection really free?', 'Yes! Doorstep sample collection by our trained phlebotomists is completely free for all Aarogyam health packages and qualifying bookings.', 3, TRUE),
('Can I book tests for multiple family members in one visit?', 'Yes. Select up to 5 family members in our booking form so one phlebotomist can collect samples for everyone in a single visit.', 4, TRUE),
('How long will it take to receive my test reports?', 'Most routine blood tests and Aarogyam profiles are delivered digitally within 12–24 hours. Specialized allergy or hormone tests take 24–72 hours.', 5, TRUE),
('Which tests require 10–12 hours of fasting?', 'Packages marked with a red asterisk (*)—typically containing Lipid Profile, Fasting Blood Sugar, or Insulin—require 10–12 hours of overnight fasting. Plain drinking water is allowed.', 6, TRUE),
('How will I receive my reports and how do I track my booking?', 'Smart PDF reports are sent to your registered Email and WhatsApp. You can also check live booking & report status anytime on the Track Reports page using your Booking ID and Mobile Number.', 7, TRUE),
('Do I have to pay online while booking?', 'No! We support "Book Now, Pay Later" — you can pay via UPI, Card, or Cash directly to the phlebotomist after your sample is collected.', 8, TRUE);

--changeset aarogyam:005-seed-partner-models
INSERT INTO cms.partner_model (badge_label, badge_style, title, description, highlights, display_order, is_active) VALUES
('Model 01', 'badge-indigo', 'Franchise Collection Centre', 'Set up a branded Aarogyam Diagnostic Collection Centre in your locality with high-margin revenue sharing and full logistics support.', 'Zero royalty & fast breakeven|Marketing & branding kit included|Real-time portal for bookings & reports', 1, TRUE),
('Model 02', 'badge-coral', 'B2B Lab & Clinic Referral (CRA)', 'Hospitals, nursing homes, and clinics can outsource specialized thyroid, vitamin, allergy, and oncology panels to our central NABL lab.', 'Barcoded cold-chain sample pickup|Dedicated B2B rate card|Co-branded digital PDF reports', 2, TRUE),
('Model 03', 'badge-teal', 'Corporate & Camp Wellness', 'Organize annual employee health checkups, pre-employment screening, and housing-society wellness camps at bulk discounted prices.', 'On-site phlebotomy team|Customized Aarogyam corporate panels|HR summary health analytics', 3, TRUE);

--changeset aarogyam:005-seed-serviceable-cities-and-slots
INSERT INTO cms.serviceable_city (city_name, pincode, region_name, earliest_slot, free_home_collection, display_order, is_active) VALUES
('Ahmedabad', '380001', 'Ahmedabad / Gujarat Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, 1, TRUE),
('Mumbai', '400001', 'Mumbai / Maharashtra Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, 2, TRUE),
('Delhi NCR', '110001', 'Delhi NCR / North Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, 3, TRUE),
('Bengaluru', '560001', 'Bengaluru / South Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, 4, TRUE),
('Surat', '395003', 'Surat / Gujarat Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, 5, TRUE),
('Pune', '411001', 'Pune / Maharashtra Zone', 'Tomorrow, 6:00 AM - 8:00 AM', TRUE, 6, TRUE);

INSERT INTO cms.collection_slot (slot_value, slot_label, display_order, is_active) VALUES
('06:00 AM - 08:00 AM', '6:00 AM – 8:00 AM (Morning Fasting)', 1, TRUE),
('08:00 AM - 10:00 AM', '8:00 AM – 10:00 AM', 2, TRUE),
('10:00 AM - 12:00 PM', '10:00 AM – 12:00 PM', 3, TRUE),
('04:00 PM - 07:00 PM', '4:00 PM – 7:00 PM (Evening)', 4, TRUE);
