--liquibase formatted sql

--changeset aarogyam:006-seed-lab-tests
INSERT INTO catalog.lab_test (name, category, description, price, fasting_required, report_time, sample_type, popular, display_order, is_active) VALUES
('Complete Blood Count (CBC)', 'Blood', 'Hemoglobin, WBC, RBC, platelets and differential counts', 300, FALSE, 'Same day', 'Blood (EDTA)', TRUE, 1, TRUE),
('Thyroid Profile (T3, T4, TSH)', 'Hormone', 'Screens overall thyroid gland function', 450, FALSE, 'Next day', 'Blood (Serum)', TRUE, 2, TRUE),
('Lipid Profile', 'Heart', 'Total Cholesterol, HDL, LDL, VLDL, and Triglycerides', 500, TRUE, 'Same day', 'Blood (Serum)', TRUE, 3, TRUE),
('HbA1c (Glycosylated Hemoglobin)', 'Diabetes', '3-month average blood sugar control marker', 450, FALSE, 'Same day', 'Blood (EDTA)', TRUE, 4, TRUE),
('Fasting Blood Sugar', 'Diabetes', 'Blood glucose level after 8–12 hours of fasting', 100, TRUE, 'Same day', 'Blood (Fluoride)', TRUE, 5, TRUE),
('Liver Function Test (LFT)', 'Liver', 'Bilirubin, SGOT, SGPT, ALP, Total Protein and Albumin', 600, FALSE, 'Same day', 'Blood (Serum)', TRUE, 6, TRUE),
('Kidney Function Test (KFT)', 'Kidney', 'Urea, Creatinine, Uric Acid, BUN and Electrolytes', 650, FALSE, 'Same day', 'Blood (Serum)', TRUE, 7, TRUE),
('Vitamin D (25-OH)', 'Vitamin', 'Checks Vitamin D3 levels for bone & immunity health', 900, FALSE, 'Next day', 'Blood (Serum)', TRUE, 8, TRUE),
('Vitamin B12', 'Vitamin', 'Checks cyanocobalamin levels for energy & nerves', 700, FALSE, 'Next day', 'Blood (Serum)', TRUE, 9, TRUE),
('Urine Routine & Microscopy', 'Urine', 'Physical, chemical and microscopic urine examination', 150, FALSE, 'Same day', 'Urine', FALSE, 10, TRUE),
('Iron Studies & Ferritin', 'Blood', 'Serum Iron, TIBC, UIBC, Transferrin Saturation and Ferritin', 750, TRUE, 'Same day', 'Blood (Serum)', TRUE, 11, TRUE),
('CRP (C-Reactive Protein)', 'Heart', 'Quantitative inflammation and cardiac risk marker', 420, FALSE, 'Same day', 'Blood (Serum)', TRUE, 12, TRUE),
('Active Vitamin B12 (Holotranscobalamin)', 'Vitamin', 'Biologically active B12 levels for nerve and energy health', 1100, FALSE, 'Next day', 'Blood (Serum)', TRUE, 13, TRUE),
('HOMA-IR Insulin Resistance', 'Diabetes', 'Fasting insulin + glucose index for early metabolic risk', 850, TRUE, 'Next day', 'Blood (Serum)', TRUE, 14, TRUE),
('Testosterone Total', 'Hormone', 'Total serum testosterone for vitality and endocrine evaluation', 650, TRUE, 'Same day', 'Blood (Serum)', FALSE, 15, TRUE),
('PCOD / PCOS Hormone Panel', 'Hormone', 'LH, FSH, Prolactin, TSH, Total Testosterone & DHEA-S', 1450, FALSE, 'Next day', 'Blood (Serum)', TRUE, 16, TRUE),
('Anti-CCP (Rheumatoid)', 'Arthritis', 'Specific autoantibody marker for early rheumatoid arthritis', 1200, FALSE, 'Next day', 'Blood (Serum)', FALSE, 17, TRUE),
('Dengue NS1 & IgM Combo', 'Fever', 'Early antigen and antibody screening for dengue fever', 950, FALSE, 'Within 6 hrs', 'Blood (Serum)', TRUE, 18, TRUE),
('ESR (Erythrocyte Sedimentation Rate)', 'Blood', 'Routine inflammation and infection screening test', 120, FALSE, 'Same day', 'Blood (EDTA)', FALSE, 19, TRUE),
('PSA Total (Prostate Specific Antigen)', 'Cancer', 'Prostate health screening marker for men aged 45+', 700, FALSE, 'Same day', 'Blood (Serum)', FALSE, 20, TRUE),
('CA-125 Ovarian Marker', 'Cancer', 'Gynecological screening & monitoring biomarker', 950, FALSE, 'Next day', 'Blood (Serum)', FALSE, 21, TRUE),
('Food Intolerance IgG Screening', 'Allergy', 'Screens reactivity across 200+ common Indian food items', 6500, FALSE, '48-72 hrs', 'Blood (Serum)', TRUE, 22, TRUE);

--changeset aarogyam:006-seed-health-packages
INSERT INTO catalog.health_package (name, category, description, parameters_count, price, mrp, includes, fasting_required, report_time, popular, ideal_for, offer_badge, display_order, is_active) VALUES
('Aarogyam Basic', 'AAROGYAM', 'Essential yearly preventive health checkup covering vital organs', 66, 999, 1800,
 'Complete Blood Count (24), Lipid Profile (8), Liver Function Test (11), Kidney Function Test (9), Thyroid Profile (3), Fasting Blood Sugar, Urine Routine (10)',
 TRUE, '24 Hours', TRUE, 'Adults 18+ Yearly Screening', 'BESTSELLER', 1, TRUE),

('Aarogyam Executive', 'AAROGYAM', 'Ideal annual executive health screening covering organs, heart and thyroid', 78, 1550, 2900,
 'CBC (24), Liver (11), Kidney (9), Lipid (8), Thyroid (3), HbA1c, Iron Studies (4), Calcium, Electrolytes, Urine Routine',
 TRUE, '24 Hours', TRUE, 'Working Professionals', '47% OFF', 2, TRUE),

('Aarogyam Advanced', 'AAROGYAM', 'Complete full-body checkup enriched with vitamins, iron, and thyroid panels', 90, 1799, 3200,
 'Aarogyam Basic (66) + HbA1c (2), Vitamin D (25-OH), Vitamin B12, Iron Studies (4), Electrolytes (3), Calcium, Phosphorus, Pancreatic Amylase & Lipase',
 TRUE, '24 Hours', TRUE, 'Complete Preventive Checkup', 'MOST POPULAR', 3, TRUE),

('Aarogyam Couple 1 Plus 1', 'COUPLE', 'Value 1+1 full body preventive health package for two family members', 98, 3400, 7480,
 '2x Comprehensive Panels: CBC, Thyroid, Lipid, LFT, KFT, HbA1c, Vitamin D, Vitamin B12, Iron Deficiency, Cardiac Risk & Electrolytes',
 TRUE, '24 Hours', TRUE, 'Couples & Family (2 Persons)', '55% OFF • 1+1', 4, TRUE),

('Aarogyam Senior Citizen', 'SENIOR', 'Comprehensive geriatric checkup tailored for parents aged 60+', 127, 2499, 4500,
 'Aarogyam Advanced (90) + Cardiac Risk hs-CRP, Apo-A1, Apo-B, Rheumatoid Factor, Bone Calcium, Vitamin Profile, PSA / CA-125, Complete Urine & Microalbumin',
 TRUE, '24 Hours', TRUE, 'Senior Citizens Age 60+', 'SENIOR CARE', 5, TRUE),

('Aarogyam Women', 'WOMEN', 'Women-focused wellness, hormonal, thyroid, iron & bone health panel', 103, 1999, 3500,
 'CBC, Thyroid (T3, T4, TSH), Iron & Ferritin, Vitamin D, Vitamin B12, Calcium, Lipid Profile, Liver & Kidney Profiles, HbA1c, Hormone & Bone Markers',
 TRUE, '24 Hours', TRUE, 'Women Ages 18-55', 'WOMEN SPECIAL', 6, TRUE),

('Aarogyam Male Wellness', 'AAROGYAM', 'Targeted men''s preventive panel with cardiac, liver, thyroid and testosterone', 103, 2500, 4600,
 'CBC, Lipid, Cardiac Apo-A1/B/hs-CRP, Liver, Kidney, Thyroid, HbA1c, Vitamin D, Vitamin B12, Total Testosterone, Iron Studies',
 TRUE, '24 Hours', TRUE, 'Men Ages 25-60', 'MEN CARE', 7, TRUE),

('Healthy 2026 Couple Special', 'COUPLE', 'Premium 1+1 wellness checkup with vitamins, thyroid and cardiac risk for two', 106, 3700, 8100,
 '2x Full Body Panels: 106 Parameters each including Vitamins D & B12, HbA1c, Thyroid, Cardiac Apo-lipoproteins, LFT, KFT, CBC',
 TRUE, '24 Hours', TRUE, '2 Adults Full Body Wellness', '54% OFF • 1+1', 8, TRUE),

('Senior Citizen Couple Care', 'SENIOR', 'Complete geriatric screening for parents with cardiac, bone, kidney & cancer markers', 127, 4699, 9000,
 '2x 127 Parameters: CBC, Heart, Kidney, Liver, Thyroid, Vitamin D & B12, Calcium, Rheumatoid Factor, PSA/CA-125, HbA1c',
 TRUE, '24 Hours', FALSE, 'Parents / Senior Citizens (2 Persons)', 'PARENTS OFFER', 9, TRUE),

('Aarogyam XL With Allergy Screening', 'AAROGYAM', 'Ultra-comprehensive full body checkup plus IgE allergy & autoimmune markers', 148, 5999, 10800,
 'All 122 Complete Health Parameters + Total IgE, Food & Respiratory Allergy Panel, Homocysteine, Vitamin E, Zinc, Magnesium',
 TRUE, '24-48 Hours', FALSE, 'Executive & Allergy Care', 'ALLERGY + FULL BODY', 10, TRUE),

('Complete Health Check With Vitamins', 'WELLNESS', 'Full body checkup enriched with Vitamin D, B12, Iron & Thyroid panels', 122, 2075, 4200,
 'CBC, Thyroid Profile, Vitamin D, Vitamin B12, Iron & Ferritin, HbA1c, Lipid, LFT, KFT, Electrolytes, Calcium, Arthritis & Cardiac Markers',
 TRUE, '24 Hours', TRUE, 'Fatigue & Immunity Care', '51% OFF', 11, TRUE),

('Advance Thyroid & Hormone Profile', 'WELLNESS', 'In-depth thyroid evaluation including Free T3, Free T4, TSH & Anti-TPO', 8, 850, 1600,
 'Total T3, Total T4, TSH Ultra-sensitive, Free T3 (FT3), Free T4 (FT4), Anti-TPO Antibodies, Anti-Thyroglobulin, Ferritin',
 FALSE, 'Same Day', TRUE, 'Thyroid & Metabolism Care', 'NO FASTING', 12, TRUE),

('Comprehensive Diabetic Profile', 'WELLNESS', 'Complete diabetes monitoring covering 3-month sugar, insulin and kidney check', 72, 1650, 3100,
 'HbA1c, Fasting Glucose, Fasting Insulin, HOMA-IR, Urine Microalbumin, KFT, Lipid Profile, CBC, Liver Enzymes',
 TRUE, '24 Hours', TRUE, 'Diabetic & Pre-Diabetic Care', 'DIABETES CARE', 13, TRUE),

('PCOD & Women Hormone Care', 'WELLNESS', 'Designed for irregular cycles, PCOS screening, hair fall and hormonal balance', 64, 2199, 3900,
 'LH, FSH, Prolactin, TSH, Total Testosterone, DHEA-S, AMH Screening Marker, HbA1c, Vitamin D, B12, Ferritin, CBC',
 TRUE, '24 Hours', TRUE, 'Women Hormonal & PCOD Care', 'PCOD PANEL', 14, TRUE),

('Bone, Joint & Arthritis Profile', 'WELLNESS', 'Checks joint inflammation, rheumatoid markers, calcium and Vitamin D3', 58, 1899, 3500,
 'Rheumatoid Factor (RA), Anti-CCP, CRP, ESR, Uric Acid, Calcium, Phosphorus, Alkaline Phosphatase, Vitamin D (25-OH), CBC',
 TRUE, '24 Hours', FALSE, 'Joint Pain & Bone Strength', 'ARTHRITIS CARE', 15, TRUE),

('Jaanch Fever Panel Advanced', 'WELLNESS', 'Rapid infection panel for persistent fever, malaria, dengue, typhoid & CBC', 42, 1950, 3400,
 'CBC with ESR, Dengue NS1 & IgM, Malaria Antigen, Typhoid Widal & IgM, Urine Routine, SGOT, SGPT, CRP',
 FALSE, '6-12 Hours', TRUE, 'Acute Fever & Infections', '6-HR REPORT', 16, TRUE);

--changeset aarogyam:006-seed-promo-offers
INSERT INTO catalog.promo_offer (code, title, description, discount_percent, max_discount, min_order_amount, badge_text, valid_until, display_order, is_active) VALUES
('AAROGYAM15', 'Flat 15% Extra Off on Orders Above ₹1,500', 'Applicable on all Aarogyam Flagship & Wellness Profiles above ₹1,500.', 15, 500, 1500, 'FLAT 15% OFF', '2027-12-31', 1, TRUE),
('FAMILY20', '20% Off on Couple & Family Bookings', 'Book for 2+ patients or Couple 1+1 packages and save up to ₹900 extra.', 20, 900, 3000, 'FAMILY 20% OFF', '2027-12-31', 2, TRUE),
('SENIOR10', '10% Senior Citizen Wellness Benefit', 'Special savings for parents and senior citizens on all lab tests & packages.', 10, 400, 900, 'SENIOR CARE 10%', '2027-12-31', 3, TRUE),
('FIRSTTEST', '12% Instant Welcome Offer', 'Valid on first online home sample collection booking across any test or package.', 12, 300, 500, 'WELCOME 12%', '2027-12-31', 4, TRUE)
ON CONFLICT (code) DO NOTHING;
