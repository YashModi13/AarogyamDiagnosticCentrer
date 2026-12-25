--liquibase formatted sql

--changeset aarogyam:021-orders-indexes
-- Orders: bookings queue, tracking, role assignments, status & message filters
CREATE INDEX IF NOT EXISTS idx_booking_created_id
  ON orders.booking (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_booking_phone_id
  ON orders.booking (phone, id);

CREATE INDEX IF NOT EXISTS idx_booking_status_created
  ON orders.booking (UPPER(status), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_booking_phlebo_status
  ON orders.booking (assigned_phlebotomist_id, UPPER(status));

CREATE INDEX IF NOT EXISTS idx_booking_tech_status
  ON orders.booking (assigned_technician_id, UPPER(status));

CREATE INDEX IF NOT EXISTS idx_booking_patho_status
  ON orders.booking (assigned_pathologist_id, UPPER(status));

CREATE INDEX IF NOT EXISTS idx_booking_pref_date_home
  ON orders.booking (preferred_date, home_collection);

CREATE INDEX IF NOT EXISTS idx_booking_msg_flags
  ON orders.booking (whatsapp_sent, sms_sent);

-- Orders: customer notifications feed, unread counts & booking alert enrichment
CREATE INDEX IF NOT EXISTS idx_cust_notif_created_id
  ON orders.customer_notification (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_cust_notif_phone_created_id
  ON orders.customer_notification (phone, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_cust_notif_phone_unread
  ON orders.customer_notification (phone)
  WHERE is_read = FALSE;

CREATE INDEX IF NOT EXISTS idx_cust_notif_booking_created_id
  ON orders.customer_notification (booking_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_cust_notif_booking_unread
  ON orders.customer_notification (booking_id)
  WHERE is_read = FALSE;

CREATE INDEX IF NOT EXISTS idx_cust_notif_channels_read
  ON orders.customer_notification (whatsapp_sent, sms_sent, is_read);

-- Orders: prescriptions & inquiries queues
CREATE INDEX IF NOT EXISTS idx_rx_created_id
  ON orders.prescription_request (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_rx_status_created
  ON orders.prescription_request (UPPER(status), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_rx_phone
  ON orders.prescription_request (phone);

CREATE INDEX IF NOT EXISTS idx_inquiry_created_id
  ON orders.inquiry (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_inquiry_status_created
  ON orders.inquiry (UPPER(status), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inquiry_type_created
  ON orders.inquiry (inquiry_type, created_at DESC);

--changeset aarogyam:021-catalog-indexes
-- Catalog: public package/test listings, category filters, promo code validation
CREATE INDEX IF NOT EXISTS idx_health_pkg_active_order
  ON catalog.health_package (is_active, display_order, id);

CREATE INDEX IF NOT EXISTS idx_health_pkg_active_cat_order
  ON catalog.health_package (UPPER(category), display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_lab_test_active_order
  ON catalog.lab_test (is_active, display_order, id);

CREATE INDEX IF NOT EXISTS idx_lab_test_active_cat_order
  ON catalog.lab_test (UPPER(category), display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_catalog_cat_type_active_order
  ON catalog.catalog_category (UPPER(category_type), is_active, display_order, id);

CREATE INDEX IF NOT EXISTS idx_catalog_cat_type_code_upper
  ON catalog.catalog_category (UPPER(category_type), UPPER(code));

CREATE INDEX IF NOT EXISTS idx_promo_offer_active_order
  ON catalog.promo_offer (is_active, display_order, id);

CREATE INDEX IF NOT EXISTS idx_promo_offer_active_code_upper
  ON catalog.promo_offer (UPPER(code))
  WHERE is_active = TRUE;

--changeset aarogyam:021-admin-indexes
-- Admin: login lookup, staff role dropdowns, audit trail & backup history filtering
CREATE INDEX IF NOT EXISTS idx_admin_user_lower_username_active
  ON admin.admin_user (LOWER(username))
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_admin_user_active_role_name
  ON admin.admin_user (is_active, role, full_name);

CREATE INDEX IF NOT EXISTS idx_admin_user_role_upper_active
  ON admin.admin_user (UPPER(role), is_active);

CREATE INDEX IF NOT EXISTS idx_activity_log_created_id
  ON admin.activity_log (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_activity_log_role_created_id
  ON admin.activity_log (UPPER(actor_role), created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_activity_log_entity_created_id
  ON admin.activity_log (UPPER(entity_type), created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_db_backup_history_type_created
  ON admin.db_backup_history (UPPER(operation_type), created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_role_permission_active_code
  ON admin.role_permission (is_active, role_code);

--changeset aarogyam:021-cms-indexes
-- CMS: bootstrap, home payload, pincode check & lookup options
CREATE INDEX IF NOT EXISTS idx_serviceable_city_active_pincode
  ON cms.serviceable_city (pincode)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_serviceable_city_active_order
  ON cms.serviceable_city (display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_lookup_option_group_active_order
  ON cms.lookup_option (UPPER(lookup_group), is_active, display_order, id);

CREATE INDEX IF NOT EXISTS idx_lookup_option_group_code_active
  ON cms.lookup_option (UPPER(lookup_group), UPPER(option_code))
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_nav_link_active_loc_order
  ON cms.nav_link (location, display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_home_section_active_order
  ON cms.home_section (display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_hero_slide_active_order
  ON cms.hero_offer_slide (display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_trust_metric_active_group_order
  ON cms.trust_metric (section_group, display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_workflow_step_active_order
  ON cms.workflow_step (display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_advantage_item_active_order
  ON cms.advantage_item (display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_faq_item_active_order
  ON cms.faq_item (display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_partner_model_active_order
  ON cms.partner_model (display_order, id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_collection_slot_active_order
  ON cms.collection_slot (display_order, id)
  WHERE is_active = TRUE;
