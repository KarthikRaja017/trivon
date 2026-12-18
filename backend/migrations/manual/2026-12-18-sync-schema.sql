-- Trivon schema sync — generated from SQLAlchemy models.
-- Regenerate:  python generate_sync_sql.py   (from backend/)
-- Apply: paste this whole file into the Supabase SQL Editor and Run,
--        OR run:  python sync_schema.py
-- Idempotent: safe to run repeatedly. Only adds missing
-- tables/columns/indexes/foreign keys; drops legacy
-- users.plain_password. No data is deleted or rewritten.

BEGIN;

-- 1. Missing tables (foreign keys are added in step 4, after every
--    table and column exists — users <-> pg_properties is circular).
CREATE TABLE IF NOT EXISTS "access_logs" (
    "pg_id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36),
    "resident_name" VARCHAR(100) NOT NULL,
    "room_number" VARCHAR(20),
    "access_point" VARCHAR(50) NOT NULL,
    "method" VARCHAR(30) NOT NULL,
    "direction" VARCHAR(10) DEFAULT 'entry' NOT NULL,
    "scan_time" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "audit_logs" (
    "pg_id" VARCHAR(36),
    "actor_id" VARCHAR(36),
    "actor_name" VARCHAR(150),
    "actor_role" VARCHAR(30),
    "action" VARCHAR(80) NOT NULL,
    "entity" VARCHAR(60) NOT NULL,
    "entity_id" VARCHAR(36),
    "description" VARCHAR(500) NOT NULL,
    "meta" JSON DEFAULT '{}'::json NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "cleaning_schedules" (
    "pg_id" VARCHAR(36) NOT NULL,
    "room_id" VARCHAR(36),
    "common_area" VARCHAR(100),
    "assigned_staff_id" VARCHAR(36),
    "scheduled_date" DATE NOT NULL,
    "time_slot" VARCHAR(50) NOT NULL,
    "priority" VARCHAR(20) DEFAULT 'medium' NOT NULL,
    "status" VARCHAR(20) DEFAULT 'scheduled' NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "curfew_requests" (
    "resident_id" VARCHAR(36) NOT NULL,
    "request_date" DATE NOT NULL,
    "expected_return_time" TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    "reason" VARCHAR(255) NOT NULL,
    "status" VARCHAR(30) DEFAULT 'pending' NOT NULL,
    "approved_by" VARCHAR(36),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "expense_records" (
    "pg_id" VARCHAR(36) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "amount" NUMERIC(10, 2) NOT NULL,
    "expense_date" DATE NOT NULL,
    "paid_by" VARCHAR(36),
    "payment_method" VARCHAR(30) NOT NULL,
    "receipt_photo" VARCHAR(255),
    "vendor_name" VARCHAR(100),
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "financial_settings" (
    "pg_id" VARCHAR(36) NOT NULL UNIQUE,
    "default_rent_due_day" INTEGER DEFAULT 5 NOT NULL,
    "late_fee_percent" NUMERIC(5, 2) DEFAULT 0.0 NOT NULL,
    "late_fee_type" VARCHAR(10) DEFAULT 'percent' NOT NULL,
    "late_fee_flat" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "grace_days" INTEGER DEFAULT 0 NOT NULL,
    "tax_percent" NUMERIC(5, 2) DEFAULT 0.0 NOT NULL,
    "show_net_profit" BOOLEAN DEFAULT true NOT NULL,
    "show_pending_dues" BOOLEAN DEFAULT true NOT NULL,
    "currency_symbol" VARCHAR(10) DEFAULT '₹' NOT NULL,
    "owner_upi_id" VARCHAR(100),
    "owner_upi_name" VARCHAR(150),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "gate_passes" (
    "pg_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36) NOT NULL,
    "pass_type" VARCHAR(30) DEFAULT 'late_entry' NOT NULL,
    "pass_date" DATE NOT NULL,
    "expected_time" TIMESTAMP WITHOUT TIME ZONE,
    "reason" VARCHAR(500) NOT NULL,
    "guest_name" VARCHAR(100),
    "guest_phone" VARCHAR(15),
    "status" VARCHAR(20) DEFAULT 'pending' NOT NULL,
    "decided_by" VARCHAR(36),
    "decision_note" VARCHAR(500),
    "decided_at" TIMESTAMP WITHOUT TIME ZONE,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "grocery_items" (
    "pg_id" VARCHAR(36) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "category" VARCHAR(50) DEFAULT 'Weekly' NOT NULL,
    "unit" VARCHAR(20) NOT NULL,
    "current_stock" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "minimum_stock_alert" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "cost_per_unit" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "last_restocked_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "grocery_purchases" (
    "pg_id" VARCHAR(36) NOT NULL,
    "item_id" VARCHAR(36) NOT NULL,
    "quantity" NUMERIC(10, 2) NOT NULL,
    "cost_per_unit" NUMERIC(10, 2) NOT NULL,
    "total_cost" NUMERIC(10, 2) NOT NULL,
    "purchased_by" VARCHAR(36) NOT NULL,
    "purchased_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "invoice_photo" VARCHAR(255),
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "grocery_usages" (
    "pg_id" VARCHAR(36) NOT NULL,
    "item_id" VARCHAR(36) NOT NULL,
    "quantity_used" NUMERIC(10, 2) NOT NULL,
    "date" DATE NOT NULL,
    "logged_by" VARCHAR(36) NOT NULL,
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "guest_meal_requests" (
    "pg_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36) NOT NULL,
    "guest_name" VARCHAR(100),
    "meal_type" VARCHAR(20) NOT NULL,
    "date" DATE NOT NULL,
    "guest_count" INTEGER DEFAULT 1 NOT NULL,
    "charge_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "status" VARCHAR(20) DEFAULT 'pending' NOT NULL,
    "notes" TEXT,
    "decided_by" VARCHAR(36),
    "decided_at" TIMESTAMP WITHOUT TIME ZONE,
    "other_charge_id" VARCHAR(36),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "inventory_allocations" (
    "inventory_item_id" VARCHAR(36) NOT NULL,
    "room_id" VARCHAR(36),
    "quantity" INTEGER DEFAULT 1 NOT NULL,
    "notes" VARCHAR(255),
    "allocated_to" VARCHAR(100),
    "status" VARCHAR(20) DEFAULT 'active' NOT NULL,
    "returned_at" TIMESTAMP WITHOUT TIME ZONE,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "inventory_documents" (
    "inventory_item_id" VARCHAR(36) NOT NULL,
    "document_type" VARCHAR(50) DEFAULT 'invoice' NOT NULL,
    "file_path" VARCHAR(255) NOT NULL,
    "file_name" VARCHAR(100) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "notes" VARCHAR(255),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "inventory_items" (
    "pg_id" VARCHAR(36) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "total_quantity" INTEGER DEFAULT 0 NOT NULL,
    "in_use_quantity" INTEGER DEFAULT 0 NOT NULL,
    "maintenance_quantity" INTEGER DEFAULT 0 NOT NULL,
    "location" VARCHAR(100),
    "unit_price" INTEGER DEFAULT 0 NOT NULL,
    "min_threshold" INTEGER DEFAULT 5 NOT NULL,
    "item_type" VARCHAR(20) DEFAULT 'asset' NOT NULL,
    "asset_tag" VARCHAR(50),
    "condition" VARCHAR(30) DEFAULT 'good' NOT NULL,
    "unit" VARCHAR(20) DEFAULT 'pcs' NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "maintenance_comments" (
    "request_id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "comment" TEXT NOT NULL,
    "images" JSON DEFAULT '[]'::json,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "maintenance_requests" (
    "pg_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36) NOT NULL,
    "assigned_to" VARCHAR(36),
    "room_id" VARCHAR(36),
    "category" VARCHAR(50) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "description" TEXT NOT NULL,
    "priority" VARCHAR(20) DEFAULT 'medium' NOT NULL,
    "status" VARCHAR(20) DEFAULT 'open' NOT NULL,
    "images" JSON DEFAULT '[]'::json NOT NULL,
    "resolution_notes" TEXT,
    "resolved_at" TIMESTAMP WITHOUT TIME ZONE,
    "resolved_by" VARCHAR(36),
    "estimated_cost" NUMERIC(10, 2),
    "actual_cost" NUMERIC(10, 2),
    "vendor_name" VARCHAR(100),
    "vendor_phone" VARCHAR(15),
    "resident_rating" INTEGER,
    "resident_feedback" TEXT,
    "due_date" DATE,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "maintenance_status_logs" (
    "request_id" VARCHAR(36) NOT NULL,
    "changed_by" VARCHAR(36) NOT NULL,
    "old_status" VARCHAR(20) NOT NULL,
    "new_status" VARCHAR(20) NOT NULL,
    "note" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "meal_attendance" (
    "pg_id" VARCHAR(36) NOT NULL,
    "date" DATE NOT NULL,
    "meal_type" VARCHAR(20) NOT NULL,
    "total_expected" INTEGER DEFAULT 0 NOT NULL,
    "total_claimed" INTEGER DEFAULT 0 NOT NULL,
    "total_missed" INTEGER DEFAULT 0 NOT NULL,
    "recorded_by" VARCHAR(36) NOT NULL,
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "meal_feedbacks" (
    "resident_id" VARCHAR(36) NOT NULL,
    "pg_id" VARCHAR(36) NOT NULL,
    "date" DATE NOT NULL,
    "meal_type" VARCHAR(20) NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "meal_plans" (
    "pg_id" VARCHAR(36) NOT NULL UNIQUE,
    "breakfast_enabled" BOOLEAN DEFAULT true NOT NULL,
    "lunch_enabled" BOOLEAN DEFAULT true NOT NULL,
    "dinner_enabled" BOOLEAN DEFAULT true NOT NULL,
    "breakfast_time" TIME WITHOUT TIME ZONE,
    "lunch_time" TIME WITHOUT TIME ZONE,
    "dinner_time" TIME WITHOUT TIME ZONE,
    "monthly_meal_cost" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "per_meal_cost" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "monthly_breakfast_fee" NUMERIC(10, 2) DEFAULT 1500.0 NOT NULL,
    "monthly_lunch_fee" NUMERIC(10, 2) DEFAULT 2000.0 NOT NULL,
    "monthly_dinner_fee" NUMERIC(10, 2) DEFAULT 2000.0 NOT NULL,
    "meal_combo_discount" NUMERIC(10, 2) DEFAULT 1000.0 NOT NULL,
    "token_system_enabled" BOOLEAN DEFAULT true NOT NULL,
    "breakfast_cutoff" TIME WITHOUT TIME ZONE,
    "lunch_cutoff" TIME WITHOUT TIME ZONE,
    "dinner_cutoff" TIME WITHOUT TIME ZONE,
    "guest_meal_charge" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "menu_notification_time" TIME WITHOUT TIME ZONE DEFAULT '21:00:00' NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "meal_tokens" (
    "resident_id" VARCHAR(36),
    "pg_id" VARCHAR(36) NOT NULL,
    "date" DATE NOT NULL,
    "meal_type" VARCHAR(20) NOT NULL,
    "status" VARCHAR(20) DEFAULT 'pending' NOT NULL,
    "claimed_at" TIMESTAMP WITHOUT TIME ZONE,
    "claimed_by_staff_id" VARCHAR(36),
    "token_code" VARCHAR(4) NOT NULL UNIQUE,
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "notices" (
    "pg_id" VARCHAR(36) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "category" VARCHAR(40) DEFAULT 'general' NOT NULL,
    "pinned" BOOLEAN DEFAULT false NOT NULL,
    "expires_at" TIMESTAMP WITHOUT TIME ZONE,
    "created_by" VARCHAR(36),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "notification_reads" (
    "user_id" VARCHAR(36) NOT NULL,
    "audit_id" VARCHAR(36) NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "other_charges" (
    "pg_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36) NOT NULL,
    "charge_type" VARCHAR(50) NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "amount" NUMERIC(10, 2) NOT NULL,
    "charge_date" DATE DEFAULT CURRENT_DATE NOT NULL,
    "is_recurring" BOOLEAN DEFAULT false NOT NULL,
    "invoice_id" VARCHAR(36),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "owner_profiles" (
    "user_id" VARCHAR(36) NOT NULL UNIQUE,
    "aadhaar_number" VARCHAR(20),
    "pan_number" VARCHAR(20),
    "business_name" VARCHAR(150),
    "trade_license_number" VARCHAR(100),
    "gstin" VARCHAR(20),
    "has_fire_safety" BOOLEAN DEFAULT false NOT NULL,
    "has_noc" BOOLEAN DEFAULT false NOT NULL,
    "has_shop_act" BOOLEAN DEFAULT false NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "package_logs" (
    "pg_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36) NOT NULL,
    "courier" VARCHAR(100),
    "description" VARCHAR(255) NOT NULL,
    "status" VARCHAR(20) DEFAULT 'received' NOT NULL,
    "received_by" VARCHAR(36),
    "collected_at" TIMESTAMP WITHOUT TIME ZONE,
    "collected_by" VARCHAR(36),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "pg_properties" (
    "name" VARCHAR(150) NOT NULL,
    "address" TEXT NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "pincode" VARCHAR(10) NOT NULL,
    "owner_id" VARCHAR(36) NOT NULL,
    "total_floors" INTEGER DEFAULT 1 NOT NULL,
    "total_rooms" INTEGER DEFAULT 0 NOT NULL,
    "total_beds" INTEGER DEFAULT 0 NOT NULL,
    "amenities" JSON DEFAULT '[]'::json NOT NULL,
    "is_active" BOOLEAN DEFAULT true NOT NULL,
    "approval_status" VARCHAR(20) DEFAULT 'pending_approval' NOT NULL,
    "subscription_plan" VARCHAR(20) DEFAULT 'free' NOT NULL,
    "subscription_start_date" TIMESTAMP WITHOUT TIME ZONE,
    "subscription_end_date" TIMESTAMP WITHOUT TIME ZONE,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "poll_votes" (
    "poll_id" VARCHAR(36) NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "option_index" INTEGER NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "polls" (
    "pg_id" VARCHAR(36) NOT NULL,
    "question" VARCHAR(300) NOT NULL,
    "options" JSON DEFAULT '[]'::json NOT NULL,
    "status" VARCHAR(20) DEFAULT 'open' NOT NULL,
    "closes_at" TIMESTAMP WITHOUT TIME ZONE,
    "created_by" VARCHAR(36),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "procurement_requests" (
    "inventory_item_id" VARCHAR(36) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" INTEGER NOT NULL,
    "status" VARCHAR(30) DEFAULT 'requested' NOT NULL,
    "notes" VARCHAR(255),
    "vendor_name" VARCHAR(120),
    "requested_by" VARCHAR(36),
    "approved_by" VARCHAR(36),
    "expected_date" DATE,
    "ordered_at" TIMESTAMP WITHOUT TIME ZONE,
    "received_at" TIMESTAMP WITHOUT TIME ZONE,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "property_settings" (
    "pg_id" VARCHAR(36) NOT NULL UNIQUE,
    "rules" TEXT,
    "grace_days" INTEGER DEFAULT 3 NOT NULL,
    "electricity_rate" NUMERIC(8, 2) DEFAULT 0 NOT NULL,
    "breakfast_cutoff" VARCHAR(5) DEFAULT '21:00' NOT NULL,
    "lunch_cutoff" VARCHAR(5) DEFAULT '09:00' NOT NULL,
    "dinner_cutoff" VARCHAR(5) DEFAULT '15:00' NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "rent_invoices" (
    "pg_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36) NOT NULL,
    "invoice_number" VARCHAR(30) NOT NULL UNIQUE,
    "billing_month" INTEGER NOT NULL,
    "billing_year" INTEGER NOT NULL,
    "rent_amount" NUMERIC(10, 2) NOT NULL,
    "meal_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "other_charges" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "discount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "late_fee" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "total_amount" NUMERIC(10, 2) NOT NULL,
    "due_date" DATE NOT NULL,
    "status" VARCHAR(20) DEFAULT 'draft' NOT NULL,
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "rent_payments" (
    "pg_id" VARCHAR(36) NOT NULL,
    "invoice_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36) NOT NULL,
    "amount_paid" NUMERIC(10, 2) NOT NULL,
    "payment_date" DATE DEFAULT CURRENT_DATE NOT NULL,
    "payment_method" VARCHAR(30) NOT NULL,
    "transaction_reference" VARCHAR(100),
    "collected_by" VARCHAR(36),
    "receipt_number" VARCHAR(30) NOT NULL UNIQUE,
    "receipt_screenshot" VARCHAR(255),
    "is_verified" BOOLEAN DEFAULT false NOT NULL,
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "resident_activity_logs" (
    "resident_id" VARCHAR(36) NOT NULL,
    "pg_id" VARCHAR(36) NOT NULL,
    "activity_type" VARCHAR(50) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "description" TEXT NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "resident_documents" (
    "resident_id" VARCHAR(36) NOT NULL,
    "document_type" VARCHAR(50) NOT NULL,
    "file_path" VARCHAR(255) NOT NULL,
    "file_name" VARCHAR(150) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "is_verified" BOOLEAN DEFAULT false NOT NULL,
    "verification_status" VARCHAR(20) DEFAULT 'pending' NOT NULL,
    "rejection_reason" TEXT,
    "verified_by" VARCHAR(36),
    "verified_at" TIMESTAMP WITHOUT TIME ZONE,
    "uploaded_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "resident_meal_plans" (
    "resident_id" VARCHAR(36) NOT NULL UNIQUE,
    "pg_id" VARCHAR(36) NOT NULL,
    "meal_plan_id" VARCHAR(36) NOT NULL,
    "breakfast_opted" BOOLEAN DEFAULT true NOT NULL,
    "lunch_opted" BOOLEAN DEFAULT true NOT NULL,
    "dinner_opted" BOOLEAN DEFAULT true NOT NULL,
    "start_date" DATE DEFAULT CURRENT_DATE NOT NULL,
    "end_date" DATE,
    "is_active" BOOLEAN DEFAULT true NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "resident_profiles" (
    "user_id" VARCHAR(36) NOT NULL UNIQUE,
    "pg_id" VARCHAR(36) NOT NULL,
    "room_id" VARCHAR(36),
    "bed_number" VARCHAR(10) NOT NULL,
    "check_in_date" DATE NOT NULL,
    "check_out_date" DATE,
    "monthly_rent" INTEGER NOT NULL,
    "security_deposit" INTEGER NOT NULL,
    "rent_due_date" INTEGER DEFAULT 5 NOT NULL,
    "status" VARCHAR(30) DEFAULT 'active' NOT NULL,
    "notice_date" DATE,
    "notice_period_days" INTEGER DEFAULT 30 NOT NULL,
    "notice_reason" TEXT,
    "expected_vacate_date" DATE,
    "kyc_status" VARCHAR(20) DEFAULT 'pending' NOT NULL,
    "settlement_dues" INTEGER,
    "settlement_damage" INTEGER,
    "settlement_refund" INTEGER,
    "settlement_checklist" JSON DEFAULT '[]'::json NOT NULL,
    "settlement_notes" TEXT,
    "settlement_recorded_at" TIMESTAMP WITHOUT TIME ZONE,
    "purpose_of_stay" VARCHAR(100) NOT NULL,
    "company_or_college" VARCHAR(150),
    "permanent_address" TEXT NOT NULL,
    "city_of_origin" VARCHAR(100) NOT NULL,
    "state_of_origin" VARCHAR(100) NOT NULL,
    "id_proof_type" VARCHAR(50) NOT NULL,
    "id_proof_number" VARCHAR(50) NOT NULL,
    "emergency_contact_name" VARCHAR(100) NOT NULL,
    "emergency_contact_phone" VARCHAR(15) NOT NULL,
    "emergency_contact_relation" VARCHAR(50) NOT NULL,
    "meal_opted" BOOLEAN DEFAULT false NOT NULL,
    "breakfast_opted" BOOLEAN DEFAULT false NOT NULL,
    "lunch_opted" BOOLEAN DEFAULT false NOT NULL,
    "dinner_opted" BOOLEAN DEFAULT false NOT NULL,
    "meal_otp" VARCHAR(4),
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "room_electricity_bills" (
    "pg_id" VARCHAR(36) NOT NULL,
    "room_id" VARCHAR(36) NOT NULL,
    "billing_month" INTEGER NOT NULL,
    "billing_year" INTEGER NOT NULL,
    "previous_reading" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "current_reading" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "rate_per_unit" NUMERIC(10, 2) DEFAULT 10.0 NOT NULL,
    "room_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "common_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "total_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "is_paid" BOOLEAN DEFAULT false NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "rooms" (
    "pg_id" VARCHAR(36) NOT NULL,
    "room_number" VARCHAR(20) NOT NULL,
    "floor" INTEGER NOT NULL,
    "room_type" VARCHAR(50) DEFAULT 'single' NOT NULL,
    "total_beds" INTEGER DEFAULT 1 NOT NULL,
    "occupied_beds" INTEGER DEFAULT 0 NOT NULL,
    "monthly_rent" INTEGER NOT NULL,
    "amenities" JSON DEFAULT '[]'::json NOT NULL,
    "status" VARCHAR(30) DEFAULT 'available' NOT NULL,
    "maintenance_beds" JSON DEFAULT '[]'::json NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "security_deposits" (
    "pg_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36) NOT NULL,
    "amount" NUMERIC(10, 2) NOT NULL,
    "paid_date" DATE NOT NULL,
    "status" VARCHAR(20) DEFAULT 'held' NOT NULL,
    "refund_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "deduction_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "refund_date" DATE,
    "deduction_reason" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "sos_events" (
    "pg_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36),
    "raised_by" VARCHAR(36),
    "raised_by_name" VARCHAR(100),
    "location" VARCHAR(150),
    "message" VARCHAR(500),
    "status" VARCHAR(20) DEFAULT 'open' NOT NULL,
    "acknowledged_by" VARCHAR(36),
    "acknowledged_at" TIMESTAMP WITHOUT TIME ZONE,
    "resolved_by" VARCHAR(36),
    "resolved_at" TIMESTAMP WITHOUT TIME ZONE,
    "note" VARCHAR(500),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "staff_attendance" (
    "pg_id" VARCHAR(36) NOT NULL,
    "staff_id" VARCHAR(36) NOT NULL,
    "attendance_date" DATE NOT NULL,
    "status" VARCHAR(20) DEFAULT 'present' NOT NULL,
    "note" VARCHAR(255),
    "marked_by" VARCHAR(36),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "staff_documents" (
    "staff_id" VARCHAR(36) NOT NULL,
    "document_type" VARCHAR(50) NOT NULL,
    "file_path" VARCHAR(255) NOT NULL,
    "file_name" VARCHAR(150) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "uploaded_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "staff_leaves" (
    "pg_id" VARCHAR(36) NOT NULL,
    "staff_id" VARCHAR(36) NOT NULL,
    "leave_type" VARCHAR(30) DEFAULT 'casual' NOT NULL,
    "from_date" DATE NOT NULL,
    "to_date" DATE NOT NULL,
    "reason" VARCHAR(500),
    "status" VARCHAR(20) DEFAULT 'pending' NOT NULL,
    "decided_by" VARCHAR(36),
    "decision_note" VARCHAR(500),
    "decided_at" TIMESTAMP WITHOUT TIME ZONE,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "staff_profiles" (
    "user_id" VARCHAR(36) UNIQUE,
    "pg_id" VARCHAR(36) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(150),
    "phone" VARCHAR(15) NOT NULL,
    "role_title" VARCHAR(50) NOT NULL,
    "salary" INTEGER DEFAULT 0 NOT NULL,
    "status" VARCHAR(20) DEFAULT 'active' NOT NULL,
    "joining_date" DATE NOT NULL,
    "shift_status" VARCHAR(20) DEFAULT 'Present' NOT NULL,
    "pan_number" VARCHAR(20),
    "bank_name" VARCHAR(100),
    "account_number" VARCHAR(30),
    "ifsc_code" VARCHAR(20),
    "profile_photo" VARCHAR(255),
    "id_proof_type" VARCHAR(50),
    "id_proof_number" VARCHAR(50),
    "id_proof_file" VARCHAR(255),
    "contract_file" VARCHAR(255),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "staff_salary_payments" (
    "staff_id" VARCHAR(36) NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "payment_date" DATE NOT NULL,
    "payment_method" VARCHAR(30) DEFAULT 'upi' NOT NULL,
    "transaction_reference" VARCHAR(100),
    "status" VARCHAR(20) DEFAULT 'paid' NOT NULL,
    "working_days" INTEGER,
    "present_days" FLOAT,
    "absent_days" FLOAT,
    "daily_rate" INTEGER,
    "deductions" INTEGER,
    "gross_amount" INTEGER,
    "payslip_file" VARCHAR(255),
    "notes" TEXT,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "staff_tasks" (
    "pg_id" VARCHAR(36) NOT NULL,
    "staff_id" VARCHAR(36) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(50) DEFAULT 'general' NOT NULL,
    "priority" VARCHAR(20) DEFAULT 'medium' NOT NULL,
    "due_date" DATE,
    "status" VARCHAR(30) DEFAULT 'assigned' NOT NULL,
    "proof_url" VARCHAR(500),
    "proof_note" VARCHAR(500),
    "assigned_by" VARCHAR(36),
    "verified_by" VARCHAR(36),
    "verified_at" TIMESTAMP WITHOUT TIME ZONE,
    "review_note" VARCHAR(500),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "stock_ledger_entries" (
    "pg_id" VARCHAR(36) NOT NULL,
    "inventory_item_id" VARCHAR(36) NOT NULL,
    "entry_type" VARCHAR(30) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" VARCHAR(255),
    "unit_cost" INTEGER DEFAULT 0 NOT NULL,
    "balance_after" INTEGER DEFAULT 0 NOT NULL,
    "created_by" VARCHAR(36),
    "created_by_name" VARCHAR(100),
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "user_device_tokens" (
    "user_id" VARCHAR(36) NOT NULL,
    "fcm_token" TEXT NOT NULL UNIQUE,
    "device_type" VARCHAR(50) DEFAULT 'web' NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "users" (
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(150) NOT NULL UNIQUE,
    "phone" VARCHAR(15) NOT NULL UNIQUE,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" VARCHAR(20) DEFAULT 'resident' NOT NULL,
    "pg_id" VARCHAR(36),
    "profile_photo" VARCHAR(255),
    "is_active" BOOLEAN DEFAULT true NOT NULL,
    "is_verified" BOOLEAN DEFAULT false NOT NULL,
    "last_login" TIMESTAMP WITHOUT TIME ZONE,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "vendor_contacts" (
    "pg_id" VARCHAR(36) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(15) NOT NULL,
    "specialty" VARCHAR(50) NOT NULL,
    "address" VARCHAR(255),
    "notes" TEXT,
    "is_active" BOOLEAN DEFAULT true NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "visitor_logs" (
    "pg_id" VARCHAR(36) NOT NULL,
    "resident_id" VARCHAR(36) NOT NULL,
    "visitor_name" VARCHAR(100) NOT NULL,
    "visitor_phone" VARCHAR(15) NOT NULL,
    "purpose" VARCHAR(255) NOT NULL,
    "entry_time" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "exit_time" TIMESTAMP WITHOUT TIME ZONE,
    "status" VARCHAR(30) DEFAULT 'checked_in' NOT NULL,
    "gate_pass_code" VARCHAR(20) NOT NULL UNIQUE,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "weekly_cleaning_schedules" (
    "pg_id" VARCHAR(36) NOT NULL,
    "floor" INTEGER NOT NULL,
    "days_of_week" VARCHAR(100) NOT NULL,
    "assigned_staff_id" VARCHAR(36),
    "time_slot" VARCHAR(50) DEFAULT 'Morning (9AM-12PM)' NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);
CREATE TABLE IF NOT EXISTS "weekly_food_menus" (
    "pg_id" VARCHAR(36) NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "breakfast_items" VARCHAR(255),
    "lunch_items" VARCHAR(255),
    "dinner_items" VARCHAR(255),
    "breakfast_price" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "lunch_price" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "dinner_price" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL,
    "id" VARCHAR(36) NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL,
    "deleted_at" TIMESTAMP WITHOUT TIME ZONE
);

-- 2. Missing columns on existing tables.
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "user_id" VARCHAR(36);
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "resident_name" VARCHAR(100);
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "room_number" VARCHAR(20);
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "access_point" VARCHAR(50);
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "method" VARCHAR(30);
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "direction" VARCHAR(10) DEFAULT 'entry' NOT NULL;
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "scan_time" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "access_logs" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "actor_id" VARCHAR(36);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "actor_name" VARCHAR(150);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "actor_role" VARCHAR(30);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "action" VARCHAR(80);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "entity" VARCHAR(60);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "entity_id" VARCHAR(36);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "description" VARCHAR(500);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "meta" JSON DEFAULT '{}'::json NOT NULL;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "room_id" VARCHAR(36);
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "common_area" VARCHAR(100);
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "assigned_staff_id" VARCHAR(36);
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "scheduled_date" DATE;
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "time_slot" VARCHAR(50);
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "priority" VARCHAR(20) DEFAULT 'medium' NOT NULL;
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'scheduled' NOT NULL;
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "cleaning_schedules" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "request_date" DATE;
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "expected_return_time" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "reason" VARCHAR(255);
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "status" VARCHAR(30) DEFAULT 'pending' NOT NULL;
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "approved_by" VARCHAR(36);
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "curfew_requests" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "category" VARCHAR(50);
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "description" VARCHAR(255);
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "amount" NUMERIC(10, 2);
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "expense_date" DATE;
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "paid_by" VARCHAR(36);
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "payment_method" VARCHAR(30);
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "receipt_photo" VARCHAR(255);
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "vendor_name" VARCHAR(100);
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "expense_records" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "default_rent_due_day" INTEGER DEFAULT 5 NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "late_fee_percent" NUMERIC(5, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "late_fee_type" VARCHAR(10) DEFAULT 'percent' NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "late_fee_flat" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "grace_days" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "tax_percent" NUMERIC(5, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "show_net_profit" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "show_pending_dues" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "currency_symbol" VARCHAR(10) DEFAULT '₹' NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "owner_upi_id" VARCHAR(100);
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "owner_upi_name" VARCHAR(150);
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "financial_settings" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "pass_type" VARCHAR(30) DEFAULT 'late_entry' NOT NULL;
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "pass_date" DATE;
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "expected_time" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "reason" VARCHAR(500);
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "guest_name" VARCHAR(100);
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "guest_phone" VARCHAR(15);
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'pending' NOT NULL;
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "decided_by" VARCHAR(36);
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "decision_note" VARCHAR(500);
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "decided_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "gate_passes" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "name" VARCHAR(100);
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "category" VARCHAR(50) DEFAULT 'Weekly' NOT NULL;
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "unit" VARCHAR(20);
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "current_stock" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "minimum_stock_alert" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "cost_per_unit" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "last_restocked_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "grocery_items" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "item_id" VARCHAR(36);
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "quantity" NUMERIC(10, 2);
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "cost_per_unit" NUMERIC(10, 2);
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "total_cost" NUMERIC(10, 2);
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "purchased_by" VARCHAR(36);
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "purchased_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "invoice_photo" VARCHAR(255);
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "grocery_purchases" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "item_id" VARCHAR(36);
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "quantity_used" NUMERIC(10, 2);
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "date" DATE;
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "logged_by" VARCHAR(36);
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "grocery_usages" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "guest_name" VARCHAR(100);
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "meal_type" VARCHAR(20);
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "date" DATE;
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "guest_count" INTEGER DEFAULT 1 NOT NULL;
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "charge_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'pending' NOT NULL;
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "decided_by" VARCHAR(36);
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "decided_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "other_charge_id" VARCHAR(36);
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "guest_meal_requests" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "inventory_item_id" VARCHAR(36);
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "room_id" VARCHAR(36);
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "quantity" INTEGER DEFAULT 1 NOT NULL;
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "notes" VARCHAR(255);
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "allocated_to" VARCHAR(100);
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'active' NOT NULL;
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "returned_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "inventory_allocations" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "inventory_item_id" VARCHAR(36);
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "document_type" VARCHAR(50) DEFAULT 'invoice' NOT NULL;
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "file_path" VARCHAR(255);
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "file_name" VARCHAR(100);
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "file_size" INTEGER;
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "mime_type" VARCHAR(100);
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "notes" VARCHAR(255);
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "inventory_documents" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "name" VARCHAR(100);
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "category" VARCHAR(50);
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "total_quantity" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "in_use_quantity" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "maintenance_quantity" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "location" VARCHAR(100);
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "unit_price" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "min_threshold" INTEGER DEFAULT 5 NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "item_type" VARCHAR(20) DEFAULT 'asset' NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "asset_tag" VARCHAR(50);
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "condition" VARCHAR(30) DEFAULT 'good' NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "unit" VARCHAR(20) DEFAULT 'pcs' NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "maintenance_comments" ADD COLUMN IF NOT EXISTS "request_id" VARCHAR(36);
ALTER TABLE "maintenance_comments" ADD COLUMN IF NOT EXISTS "user_id" VARCHAR(36);
ALTER TABLE "maintenance_comments" ADD COLUMN IF NOT EXISTS "comment" TEXT;
ALTER TABLE "maintenance_comments" ADD COLUMN IF NOT EXISTS "images" JSON DEFAULT '[]'::json;
ALTER TABLE "maintenance_comments" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "maintenance_comments" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "maintenance_comments" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "maintenance_comments" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "assigned_to" VARCHAR(36);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "room_id" VARCHAR(36);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "category" VARCHAR(50);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "title" VARCHAR(150);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "priority" VARCHAR(20) DEFAULT 'medium' NOT NULL;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'open' NOT NULL;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "images" JSON DEFAULT '[]'::json NOT NULL;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "resolution_notes" TEXT;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "resolved_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "resolved_by" VARCHAR(36);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "estimated_cost" NUMERIC(10, 2);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "actual_cost" NUMERIC(10, 2);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "vendor_name" VARCHAR(100);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "vendor_phone" VARCHAR(15);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "resident_rating" INTEGER;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "resident_feedback" TEXT;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "due_date" DATE;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "maintenance_requests" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "maintenance_status_logs" ADD COLUMN IF NOT EXISTS "request_id" VARCHAR(36);
ALTER TABLE "maintenance_status_logs" ADD COLUMN IF NOT EXISTS "changed_by" VARCHAR(36);
ALTER TABLE "maintenance_status_logs" ADD COLUMN IF NOT EXISTS "old_status" VARCHAR(20);
ALTER TABLE "maintenance_status_logs" ADD COLUMN IF NOT EXISTS "new_status" VARCHAR(20);
ALTER TABLE "maintenance_status_logs" ADD COLUMN IF NOT EXISTS "note" TEXT;
ALTER TABLE "maintenance_status_logs" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "maintenance_status_logs" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "maintenance_status_logs" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "maintenance_status_logs" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "date" DATE;
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "meal_type" VARCHAR(20);
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "total_expected" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "total_claimed" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "total_missed" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "recorded_by" VARCHAR(36);
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "meal_attendance" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "date" DATE;
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "meal_type" VARCHAR(20);
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "rating" INTEGER;
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "comment" TEXT;
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "meal_feedbacks" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "breakfast_enabled" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "lunch_enabled" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "dinner_enabled" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "breakfast_time" TIME WITHOUT TIME ZONE;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "lunch_time" TIME WITHOUT TIME ZONE;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "dinner_time" TIME WITHOUT TIME ZONE;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "monthly_meal_cost" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "per_meal_cost" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "monthly_breakfast_fee" NUMERIC(10, 2) DEFAULT 1500.0 NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "monthly_lunch_fee" NUMERIC(10, 2) DEFAULT 2000.0 NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "monthly_dinner_fee" NUMERIC(10, 2) DEFAULT 2000.0 NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "meal_combo_discount" NUMERIC(10, 2) DEFAULT 1000.0 NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "token_system_enabled" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "breakfast_cutoff" TIME WITHOUT TIME ZONE;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "lunch_cutoff" TIME WITHOUT TIME ZONE;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "dinner_cutoff" TIME WITHOUT TIME ZONE;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "guest_meal_charge" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "menu_notification_time" TIME WITHOUT TIME ZONE DEFAULT '21:00:00' NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "meal_plans" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "date" DATE;
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "meal_type" VARCHAR(20);
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'pending' NOT NULL;
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "claimed_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "claimed_by_staff_id" VARCHAR(36);
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "token_code" VARCHAR(4);
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "meal_tokens" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "title" VARCHAR(200);
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "body" TEXT;
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "category" VARCHAR(40) DEFAULT 'general' NOT NULL;
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "pinned" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "expires_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "created_by" VARCHAR(36);
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "notification_reads" ADD COLUMN IF NOT EXISTS "user_id" VARCHAR(36);
ALTER TABLE "notification_reads" ADD COLUMN IF NOT EXISTS "audit_id" VARCHAR(36);
ALTER TABLE "notification_reads" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "notification_reads" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "notification_reads" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "notification_reads" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "charge_type" VARCHAR(50);
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "description" VARCHAR(255);
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "amount" NUMERIC(10, 2);
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "charge_date" DATE DEFAULT CURRENT_DATE NOT NULL;
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "is_recurring" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "invoice_id" VARCHAR(36);
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "other_charges" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "user_id" VARCHAR(36);
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "aadhaar_number" VARCHAR(20);
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "pan_number" VARCHAR(20);
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "business_name" VARCHAR(150);
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "trade_license_number" VARCHAR(100);
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "gstin" VARCHAR(20);
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "has_fire_safety" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "has_noc" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "has_shop_act" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "owner_profiles" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "courier" VARCHAR(100);
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "description" VARCHAR(255);
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'received' NOT NULL;
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "received_by" VARCHAR(36);
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "collected_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "collected_by" VARCHAR(36);
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "package_logs" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "name" VARCHAR(150);
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "city" VARCHAR(100);
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "pincode" VARCHAR(10);
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "owner_id" VARCHAR(36);
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "total_floors" INTEGER DEFAULT 1 NOT NULL;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "total_rooms" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "total_beds" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "amenities" JSON DEFAULT '[]'::json NOT NULL;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "approval_status" VARCHAR(20) DEFAULT 'pending_approval' NOT NULL;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "subscription_plan" VARCHAR(20) DEFAULT 'free' NOT NULL;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "subscription_start_date" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "subscription_end_date" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "pg_properties" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "poll_votes" ADD COLUMN IF NOT EXISTS "poll_id" VARCHAR(36);
ALTER TABLE "poll_votes" ADD COLUMN IF NOT EXISTS "user_id" VARCHAR(36);
ALTER TABLE "poll_votes" ADD COLUMN IF NOT EXISTS "option_index" INTEGER;
ALTER TABLE "poll_votes" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "poll_votes" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "poll_votes" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "poll_votes" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "question" VARCHAR(300);
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "options" JSON DEFAULT '[]'::json NOT NULL;
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'open' NOT NULL;
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "closes_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "created_by" VARCHAR(36);
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "polls" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "inventory_item_id" VARCHAR(36);
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "quantity" INTEGER;
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "unit_price" INTEGER;
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "status" VARCHAR(30) DEFAULT 'requested' NOT NULL;
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "notes" VARCHAR(255);
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "vendor_name" VARCHAR(120);
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "requested_by" VARCHAR(36);
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "approved_by" VARCHAR(36);
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "expected_date" DATE;
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "ordered_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "received_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "procurement_requests" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "rules" TEXT;
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "grace_days" INTEGER DEFAULT 3 NOT NULL;
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "electricity_rate" NUMERIC(8, 2) DEFAULT 0 NOT NULL;
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "breakfast_cutoff" VARCHAR(5) DEFAULT '21:00' NOT NULL;
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "lunch_cutoff" VARCHAR(5) DEFAULT '09:00' NOT NULL;
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "dinner_cutoff" VARCHAR(5) DEFAULT '15:00' NOT NULL;
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "property_settings" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "invoice_number" VARCHAR(30);
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "billing_month" INTEGER;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "billing_year" INTEGER;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "rent_amount" NUMERIC(10, 2);
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "meal_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "other_charges" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "discount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "late_fee" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "total_amount" NUMERIC(10, 2);
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "due_date" DATE;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'draft' NOT NULL;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "rent_invoices" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "invoice_id" VARCHAR(36);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "amount_paid" NUMERIC(10, 2);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "payment_date" DATE DEFAULT CURRENT_DATE NOT NULL;
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "payment_method" VARCHAR(30);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "transaction_reference" VARCHAR(100);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "collected_by" VARCHAR(36);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "receipt_number" VARCHAR(30);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "receipt_screenshot" VARCHAR(255);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "is_verified" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "rent_payments" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "resident_activity_logs" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "resident_activity_logs" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "resident_activity_logs" ADD COLUMN IF NOT EXISTS "activity_type" VARCHAR(50);
ALTER TABLE "resident_activity_logs" ADD COLUMN IF NOT EXISTS "title" VARCHAR(150);
ALTER TABLE "resident_activity_logs" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "resident_activity_logs" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "resident_activity_logs" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "resident_activity_logs" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "resident_activity_logs" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "document_type" VARCHAR(50);
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "file_path" VARCHAR(255);
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "file_name" VARCHAR(150);
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "file_size" INTEGER;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "mime_type" VARCHAR(100);
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "is_verified" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "verification_status" VARCHAR(20) DEFAULT 'pending' NOT NULL;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "rejection_reason" TEXT;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "verified_by" VARCHAR(36);
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "uploaded_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "resident_documents" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "meal_plan_id" VARCHAR(36);
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "breakfast_opted" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "lunch_opted" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "dinner_opted" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "start_date" DATE DEFAULT CURRENT_DATE NOT NULL;
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "end_date" DATE;
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "resident_meal_plans" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "user_id" VARCHAR(36);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "room_id" VARCHAR(36);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "bed_number" VARCHAR(10);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "check_in_date" DATE;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "check_out_date" DATE;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "monthly_rent" INTEGER;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "security_deposit" INTEGER;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "rent_due_date" INTEGER DEFAULT 5 NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "status" VARCHAR(30) DEFAULT 'active' NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "notice_date" DATE;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "notice_period_days" INTEGER DEFAULT 30 NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "notice_reason" TEXT;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "expected_vacate_date" DATE;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "kyc_status" VARCHAR(20) DEFAULT 'pending' NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "settlement_dues" INTEGER;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "settlement_damage" INTEGER;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "settlement_refund" INTEGER;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "settlement_checklist" JSON DEFAULT '[]'::json NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "settlement_notes" TEXT;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "settlement_recorded_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "purpose_of_stay" VARCHAR(100);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "company_or_college" VARCHAR(150);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "permanent_address" TEXT;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "city_of_origin" VARCHAR(100);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "state_of_origin" VARCHAR(100);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "id_proof_type" VARCHAR(50);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "id_proof_number" VARCHAR(50);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "emergency_contact_name" VARCHAR(100);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "emergency_contact_phone" VARCHAR(15);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "emergency_contact_relation" VARCHAR(50);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "meal_opted" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "breakfast_opted" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "lunch_opted" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "dinner_opted" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "meal_otp" VARCHAR(4);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "resident_profiles" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "room_id" VARCHAR(36);
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "billing_month" INTEGER;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "billing_year" INTEGER;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "previous_reading" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "current_reading" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "rate_per_unit" NUMERIC(10, 2) DEFAULT 10.0 NOT NULL;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "room_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "common_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "total_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "is_paid" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "room_electricity_bills" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "room_number" VARCHAR(20);
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "floor" INTEGER;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "room_type" VARCHAR(50) DEFAULT 'single' NOT NULL;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "total_beds" INTEGER DEFAULT 1 NOT NULL;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "occupied_beds" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "monthly_rent" INTEGER;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "amenities" JSON DEFAULT '[]'::json NOT NULL;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "status" VARCHAR(30) DEFAULT 'available' NOT NULL;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "maintenance_beds" JSON DEFAULT '[]'::json NOT NULL;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "amount" NUMERIC(10, 2);
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "paid_date" DATE;
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'held' NOT NULL;
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "refund_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "deduction_amount" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "refund_date" DATE;
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "deduction_reason" TEXT;
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "security_deposits" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "raised_by" VARCHAR(36);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "raised_by_name" VARCHAR(100);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "location" VARCHAR(150);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "message" VARCHAR(500);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'open' NOT NULL;
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "acknowledged_by" VARCHAR(36);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "acknowledged_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "resolved_by" VARCHAR(36);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "resolved_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "note" VARCHAR(500);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "sos_events" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "staff_id" VARCHAR(36);
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "attendance_date" DATE;
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'present' NOT NULL;
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "note" VARCHAR(255);
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "marked_by" VARCHAR(36);
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_attendance" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "staff_id" VARCHAR(36);
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "document_type" VARCHAR(50);
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "file_path" VARCHAR(255);
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "file_name" VARCHAR(150);
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "file_size" INTEGER;
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "mime_type" VARCHAR(100);
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "uploaded_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_documents" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "staff_id" VARCHAR(36);
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "leave_type" VARCHAR(30) DEFAULT 'casual' NOT NULL;
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "from_date" DATE;
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "to_date" DATE;
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "reason" VARCHAR(500);
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'pending' NOT NULL;
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "decided_by" VARCHAR(36);
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "decision_note" VARCHAR(500);
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "decided_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_leaves" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "user_id" VARCHAR(36);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "name" VARCHAR(100);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "email" VARCHAR(150);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "phone" VARCHAR(15);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "role_title" VARCHAR(50);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "salary" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'active' NOT NULL;
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "joining_date" DATE;
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "shift_status" VARCHAR(20) DEFAULT 'Present' NOT NULL;
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "pan_number" VARCHAR(20);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "bank_name" VARCHAR(100);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "account_number" VARCHAR(30);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "ifsc_code" VARCHAR(20);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "profile_photo" VARCHAR(255);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "id_proof_type" VARCHAR(50);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "id_proof_number" VARCHAR(50);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "id_proof_file" VARCHAR(255);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "contract_file" VARCHAR(255);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_profiles" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "staff_id" VARCHAR(36);
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "month" INTEGER;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "year" INTEGER;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "amount" INTEGER;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "payment_date" DATE;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "payment_method" VARCHAR(30) DEFAULT 'upi' NOT NULL;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "transaction_reference" VARCHAR(100);
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'paid' NOT NULL;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "working_days" INTEGER;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "present_days" FLOAT;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "absent_days" FLOAT;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "daily_rate" INTEGER;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "deductions" INTEGER;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "gross_amount" INTEGER;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "payslip_file" VARCHAR(255);
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_salary_payments" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "staff_id" VARCHAR(36);
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "title" VARCHAR(200);
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "category" VARCHAR(50) DEFAULT 'general' NOT NULL;
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "priority" VARCHAR(20) DEFAULT 'medium' NOT NULL;
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "due_date" DATE;
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "status" VARCHAR(30) DEFAULT 'assigned' NOT NULL;
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "proof_url" VARCHAR(500);
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "proof_note" VARCHAR(500);
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "assigned_by" VARCHAR(36);
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "verified_by" VARCHAR(36);
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "review_note" VARCHAR(500);
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "staff_tasks" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "inventory_item_id" VARCHAR(36);
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "entry_type" VARCHAR(30);
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "quantity" INTEGER;
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "reason" VARCHAR(255);
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "unit_cost" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "balance_after" INTEGER DEFAULT 0 NOT NULL;
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "created_by" VARCHAR(36);
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "created_by_name" VARCHAR(100);
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "stock_ledger_entries" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "user_device_tokens" ADD COLUMN IF NOT EXISTS "user_id" VARCHAR(36);
ALTER TABLE "user_device_tokens" ADD COLUMN IF NOT EXISTS "fcm_token" TEXT;
ALTER TABLE "user_device_tokens" ADD COLUMN IF NOT EXISTS "device_type" VARCHAR(50) DEFAULT 'web' NOT NULL;
ALTER TABLE "user_device_tokens" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "user_device_tokens" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "user_device_tokens" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "user_device_tokens" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "name" VARCHAR(100);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email" VARCHAR(150);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone" VARCHAR(15);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_hash" VARCHAR(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role" VARCHAR(20) DEFAULT 'resident' NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "profile_photo" VARCHAR(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_verified" BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_login" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "name" VARCHAR(100);
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "phone" VARCHAR(15);
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "specialty" VARCHAR(50);
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "address" VARCHAR(255);
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT true NOT NULL;
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "vendor_contacts" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "resident_id" VARCHAR(36);
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "visitor_name" VARCHAR(100);
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "visitor_phone" VARCHAR(15);
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "purpose" VARCHAR(255);
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "entry_time" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "exit_time" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "status" VARCHAR(30) DEFAULT 'checked_in' NOT NULL;
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "gate_pass_code" VARCHAR(20);
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "weekly_cleaning_schedules" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "weekly_cleaning_schedules" ADD COLUMN IF NOT EXISTS "floor" INTEGER;
ALTER TABLE "weekly_cleaning_schedules" ADD COLUMN IF NOT EXISTS "days_of_week" VARCHAR(100);
ALTER TABLE "weekly_cleaning_schedules" ADD COLUMN IF NOT EXISTS "assigned_staff_id" VARCHAR(36);
ALTER TABLE "weekly_cleaning_schedules" ADD COLUMN IF NOT EXISTS "time_slot" VARCHAR(50) DEFAULT 'Morning (9AM-12PM)' NOT NULL;
ALTER TABLE "weekly_cleaning_schedules" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "weekly_cleaning_schedules" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "weekly_cleaning_schedules" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "weekly_cleaning_schedules" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "pg_id" VARCHAR(36);
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "day_of_week" INTEGER;
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "breakfast_items" VARCHAR(255);
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "lunch_items" VARCHAR(255);
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "dinner_items" VARCHAR(255);
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "breakfast_price" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "lunch_price" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "dinner_price" NUMERIC(10, 2) DEFAULT 0.0 NOT NULL;
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "id" VARCHAR(36);
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP WITHOUT TIME ZONE DEFAULT now() NOT NULL;
ALTER TABLE "weekly_food_menus" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP WITHOUT TIME ZONE;

-- 3. Indexes (unique ones are guarded: duplicate legacy
--    data raises a NOTICE instead of aborting the sync).
CREATE INDEX IF NOT EXISTS "ix_audit_logs_pg_id" ON "audit_logs" ("pg_id");
CREATE INDEX IF NOT EXISTS "ix_audit_logs_entity" ON "audit_logs" ("entity");
CREATE INDEX IF NOT EXISTS "ix_audit_logs_entity_id" ON "audit_logs" ("entity_id");
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_financial_settings_pg_id" ON "financial_settings" ("pg_id");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_financial_settings_pg_id: %', SQLERRM;
END $$;
CREATE INDEX IF NOT EXISTS "ix_grocery_items_name" ON "grocery_items" ("name");
CREATE INDEX IF NOT EXISTS "ix_grocery_usages_date" ON "grocery_usages" ("date");
CREATE INDEX IF NOT EXISTS "ix_guest_meal_requests_date" ON "guest_meal_requests" ("date");
CREATE INDEX IF NOT EXISTS "ix_meal_attendance_date" ON "meal_attendance" ("date");
CREATE INDEX IF NOT EXISTS "ix_meal_feedbacks_date" ON "meal_feedbacks" ("date");
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_meal_plans_pg_id" ON "meal_plans" ("pg_id");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_meal_plans_pg_id: %', SQLERRM;
END $$;
CREATE INDEX IF NOT EXISTS "ix_meal_tokens_date" ON "meal_tokens" ("date");
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_meal_tokens_token_code" ON "meal_tokens" ("token_code");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_meal_tokens_token_code: %', SQLERRM;
END $$;
CREATE INDEX IF NOT EXISTS "ix_notices_pg_id" ON "notices" ("pg_id");
CREATE INDEX IF NOT EXISTS "ix_notification_reads_user_id" ON "notification_reads" ("user_id");
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_notification_read" ON "notification_reads" ("user_id", "audit_id");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_notification_read: %', SQLERRM;
END $$;
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_owner_profiles_user_id" ON "owner_profiles" ("user_id");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_owner_profiles_user_id: %', SQLERRM;
END $$;
CREATE INDEX IF NOT EXISTS "ix_package_logs_pg_id" ON "package_logs" ("pg_id");
CREATE INDEX IF NOT EXISTS "ix_poll_votes_poll_id" ON "poll_votes" ("poll_id");
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_poll_vote_once" ON "poll_votes" ("poll_id", "user_id");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_poll_vote_once: %', SQLERRM;
END $$;
CREATE INDEX IF NOT EXISTS "ix_polls_pg_id" ON "polls" ("pg_id");
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_property_settings_pg_id" ON "property_settings" ("pg_id");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_property_settings_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_rent_invoices_invoice_number" ON "rent_invoices" ("invoice_number");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_rent_invoices_invoice_number: %', SQLERRM;
END $$;
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_rent_payments_receipt_number" ON "rent_payments" ("receipt_number");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_rent_payments_receipt_number: %', SQLERRM;
END $$;
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_resident_meal_plans_resident_id" ON "resident_meal_plans" ("resident_id");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_resident_meal_plans_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_resident_profiles_user_id" ON "resident_profiles" ("user_id");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_resident_profiles_user_id: %', SQLERRM;
END $$;
CREATE INDEX IF NOT EXISTS "ix_resident_profiles_meal_otp" ON "resident_profiles" ("meal_otp");
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_staff_profiles_user_id" ON "staff_profiles" ("user_id");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_staff_profiles_user_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_device_tokens_fcm_token" ON "user_device_tokens" ("fcm_token");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_user_device_tokens_fcm_token: %', SQLERRM;
END $$;
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_users_email" ON "users" ("email");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_users_email: %', SQLERRM;
END $$;
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_users_phone" ON "users" ("phone");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_users_phone: %', SQLERRM;
END $$;
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_visitor_logs_gate_pass_code" ON "visitor_logs" ("gate_pass_code");
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'skipped unique index uq_visitor_logs_gate_pass_code: %', SQLERRM;
END $$;
CREATE INDEX IF NOT EXISTS "ix_weekly_food_menus_day_of_week" ON "weekly_food_menus" ("day_of_week");

-- 4. Foreign keys (guarded the same way: orphan legacy
--    rows raise a NOTICE instead of aborting the sync).
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"access_logs"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "access_logs" ADD CONSTRAINT "fk_access_logs_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_access_logs_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"access_logs"'::regclass AND c.contype = 'f' AND a.attname = 'user_id') THEN RETURN; END IF;
    ALTER TABLE "access_logs" ADD CONSTRAINT "fk_access_logs_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_access_logs_user_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"audit_logs"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "audit_logs" ADD CONSTRAINT "fk_audit_logs_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_audit_logs_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"audit_logs"'::regclass AND c.contype = 'f' AND a.attname = 'actor_id') THEN RETURN; END IF;
    ALTER TABLE "audit_logs" ADD CONSTRAINT "fk_audit_logs_actor_id" FOREIGN KEY ("actor_id") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_audit_logs_actor_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"cleaning_schedules"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "cleaning_schedules" ADD CONSTRAINT "fk_cleaning_schedules_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_cleaning_schedules_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"cleaning_schedules"'::regclass AND c.contype = 'f' AND a.attname = 'room_id') THEN RETURN; END IF;
    ALTER TABLE "cleaning_schedules" ADD CONSTRAINT "fk_cleaning_schedules_room_id" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_cleaning_schedules_room_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"curfew_requests"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "curfew_requests" ADD CONSTRAINT "fk_curfew_requests_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_curfew_requests_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"curfew_requests"'::regclass AND c.contype = 'f' AND a.attname = 'approved_by') THEN RETURN; END IF;
    ALTER TABLE "curfew_requests" ADD CONSTRAINT "fk_curfew_requests_approved_by" FOREIGN KEY ("approved_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_curfew_requests_approved_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"expense_records"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "expense_records" ADD CONSTRAINT "fk_expense_records_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_expense_records_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"expense_records"'::regclass AND c.contype = 'f' AND a.attname = 'paid_by') THEN RETURN; END IF;
    ALTER TABLE "expense_records" ADD CONSTRAINT "fk_expense_records_paid_by" FOREIGN KEY ("paid_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_expense_records_paid_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"financial_settings"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "financial_settings" ADD CONSTRAINT "fk_financial_settings_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_financial_settings_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"gate_passes"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "gate_passes" ADD CONSTRAINT "fk_gate_passes_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_gate_passes_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"gate_passes"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "gate_passes" ADD CONSTRAINT "fk_gate_passes_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_gate_passes_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"gate_passes"'::regclass AND c.contype = 'f' AND a.attname = 'decided_by') THEN RETURN; END IF;
    ALTER TABLE "gate_passes" ADD CONSTRAINT "fk_gate_passes_decided_by" FOREIGN KEY ("decided_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_gate_passes_decided_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"grocery_items"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "grocery_items" ADD CONSTRAINT "fk_grocery_items_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_grocery_items_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"grocery_purchases"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "grocery_purchases" ADD CONSTRAINT "fk_grocery_purchases_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_grocery_purchases_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"grocery_purchases"'::regclass AND c.contype = 'f' AND a.attname = 'item_id') THEN RETURN; END IF;
    ALTER TABLE "grocery_purchases" ADD CONSTRAINT "fk_grocery_purchases_item_id" FOREIGN KEY ("item_id") REFERENCES "grocery_items" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_grocery_purchases_item_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"grocery_purchases"'::regclass AND c.contype = 'f' AND a.attname = 'purchased_by') THEN RETURN; END IF;
    ALTER TABLE "grocery_purchases" ADD CONSTRAINT "fk_grocery_purchases_purchased_by" FOREIGN KEY ("purchased_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_grocery_purchases_purchased_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"grocery_usages"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "grocery_usages" ADD CONSTRAINT "fk_grocery_usages_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_grocery_usages_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"grocery_usages"'::regclass AND c.contype = 'f' AND a.attname = 'item_id') THEN RETURN; END IF;
    ALTER TABLE "grocery_usages" ADD CONSTRAINT "fk_grocery_usages_item_id" FOREIGN KEY ("item_id") REFERENCES "grocery_items" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_grocery_usages_item_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"grocery_usages"'::regclass AND c.contype = 'f' AND a.attname = 'logged_by') THEN RETURN; END IF;
    ALTER TABLE "grocery_usages" ADD CONSTRAINT "fk_grocery_usages_logged_by" FOREIGN KEY ("logged_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_grocery_usages_logged_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"guest_meal_requests"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "guest_meal_requests" ADD CONSTRAINT "fk_guest_meal_requests_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_guest_meal_requests_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"guest_meal_requests"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "guest_meal_requests" ADD CONSTRAINT "fk_guest_meal_requests_resident_id" FOREIGN KEY ("resident_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_guest_meal_requests_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"guest_meal_requests"'::regclass AND c.contype = 'f' AND a.attname = 'decided_by') THEN RETURN; END IF;
    ALTER TABLE "guest_meal_requests" ADD CONSTRAINT "fk_guest_meal_requests_decided_by" FOREIGN KEY ("decided_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_guest_meal_requests_decided_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"guest_meal_requests"'::regclass AND c.contype = 'f' AND a.attname = 'other_charge_id') THEN RETURN; END IF;
    ALTER TABLE "guest_meal_requests" ADD CONSTRAINT "fk_guest_meal_requests_other_charge_id" FOREIGN KEY ("other_charge_id") REFERENCES "other_charges" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_guest_meal_requests_other_charge_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"inventory_allocations"'::regclass AND c.contype = 'f' AND a.attname = 'inventory_item_id') THEN RETURN; END IF;
    ALTER TABLE "inventory_allocations" ADD CONSTRAINT "fk_inventory_allocations_inventory_item_id" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_inventory_allocations_inventory_item_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"inventory_allocations"'::regclass AND c.contype = 'f' AND a.attname = 'room_id') THEN RETURN; END IF;
    ALTER TABLE "inventory_allocations" ADD CONSTRAINT "fk_inventory_allocations_room_id" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_inventory_allocations_room_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"inventory_documents"'::regclass AND c.contype = 'f' AND a.attname = 'inventory_item_id') THEN RETURN; END IF;
    ALTER TABLE "inventory_documents" ADD CONSTRAINT "fk_inventory_documents_inventory_item_id" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_inventory_documents_inventory_item_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"inventory_items"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "inventory_items" ADD CONSTRAINT "fk_inventory_items_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_inventory_items_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"maintenance_comments"'::regclass AND c.contype = 'f' AND a.attname = 'request_id') THEN RETURN; END IF;
    ALTER TABLE "maintenance_comments" ADD CONSTRAINT "fk_maintenance_comments_request_id" FOREIGN KEY ("request_id") REFERENCES "maintenance_requests" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_maintenance_comments_request_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"maintenance_comments"'::regclass AND c.contype = 'f' AND a.attname = 'user_id') THEN RETURN; END IF;
    ALTER TABLE "maintenance_comments" ADD CONSTRAINT "fk_maintenance_comments_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_maintenance_comments_user_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"maintenance_requests"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "maintenance_requests" ADD CONSTRAINT "fk_maintenance_requests_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_maintenance_requests_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"maintenance_requests"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "maintenance_requests" ADD CONSTRAINT "fk_maintenance_requests_resident_id" FOREIGN KEY ("resident_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_maintenance_requests_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"maintenance_requests"'::regclass AND c.contype = 'f' AND a.attname = 'assigned_to') THEN RETURN; END IF;
    ALTER TABLE "maintenance_requests" ADD CONSTRAINT "fk_maintenance_requests_assigned_to" FOREIGN KEY ("assigned_to") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_maintenance_requests_assigned_to: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"maintenance_requests"'::regclass AND c.contype = 'f' AND a.attname = 'room_id') THEN RETURN; END IF;
    ALTER TABLE "maintenance_requests" ADD CONSTRAINT "fk_maintenance_requests_room_id" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_maintenance_requests_room_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"maintenance_requests"'::regclass AND c.contype = 'f' AND a.attname = 'resolved_by') THEN RETURN; END IF;
    ALTER TABLE "maintenance_requests" ADD CONSTRAINT "fk_maintenance_requests_resolved_by" FOREIGN KEY ("resolved_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_maintenance_requests_resolved_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"maintenance_status_logs"'::regclass AND c.contype = 'f' AND a.attname = 'request_id') THEN RETURN; END IF;
    ALTER TABLE "maintenance_status_logs" ADD CONSTRAINT "fk_maintenance_status_logs_request_id" FOREIGN KEY ("request_id") REFERENCES "maintenance_requests" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_maintenance_status_logs_request_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"maintenance_status_logs"'::regclass AND c.contype = 'f' AND a.attname = 'changed_by') THEN RETURN; END IF;
    ALTER TABLE "maintenance_status_logs" ADD CONSTRAINT "fk_maintenance_status_logs_changed_by" FOREIGN KEY ("changed_by") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_maintenance_status_logs_changed_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"meal_attendance"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "meal_attendance" ADD CONSTRAINT "fk_meal_attendance_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_meal_attendance_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"meal_attendance"'::regclass AND c.contype = 'f' AND a.attname = 'recorded_by') THEN RETURN; END IF;
    ALTER TABLE "meal_attendance" ADD CONSTRAINT "fk_meal_attendance_recorded_by" FOREIGN KEY ("recorded_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_meal_attendance_recorded_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"meal_feedbacks"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "meal_feedbacks" ADD CONSTRAINT "fk_meal_feedbacks_resident_id" FOREIGN KEY ("resident_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_meal_feedbacks_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"meal_feedbacks"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "meal_feedbacks" ADD CONSTRAINT "fk_meal_feedbacks_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_meal_feedbacks_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"meal_plans"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "meal_plans" ADD CONSTRAINT "fk_meal_plans_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_meal_plans_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"meal_tokens"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "meal_tokens" ADD CONSTRAINT "fk_meal_tokens_resident_id" FOREIGN KEY ("resident_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_meal_tokens_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"meal_tokens"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "meal_tokens" ADD CONSTRAINT "fk_meal_tokens_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_meal_tokens_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"meal_tokens"'::regclass AND c.contype = 'f' AND a.attname = 'claimed_by_staff_id') THEN RETURN; END IF;
    ALTER TABLE "meal_tokens" ADD CONSTRAINT "fk_meal_tokens_claimed_by_staff_id" FOREIGN KEY ("claimed_by_staff_id") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_meal_tokens_claimed_by_staff_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"notices"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "notices" ADD CONSTRAINT "fk_notices_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_notices_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"notices"'::regclass AND c.contype = 'f' AND a.attname = 'created_by') THEN RETURN; END IF;
    ALTER TABLE "notices" ADD CONSTRAINT "fk_notices_created_by" FOREIGN KEY ("created_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_notices_created_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"notification_reads"'::regclass AND c.contype = 'f' AND a.attname = 'user_id') THEN RETURN; END IF;
    ALTER TABLE "notification_reads" ADD CONSTRAINT "fk_notification_reads_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_notification_reads_user_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"other_charges"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "other_charges" ADD CONSTRAINT "fk_other_charges_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_other_charges_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"other_charges"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "other_charges" ADD CONSTRAINT "fk_other_charges_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_other_charges_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"other_charges"'::regclass AND c.contype = 'f' AND a.attname = 'invoice_id') THEN RETURN; END IF;
    ALTER TABLE "other_charges" ADD CONSTRAINT "fk_other_charges_invoice_id" FOREIGN KEY ("invoice_id") REFERENCES "rent_invoices" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_other_charges_invoice_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"owner_profiles"'::regclass AND c.contype = 'f' AND a.attname = 'user_id') THEN RETURN; END IF;
    ALTER TABLE "owner_profiles" ADD CONSTRAINT "fk_owner_profiles_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_owner_profiles_user_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"package_logs"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "package_logs" ADD CONSTRAINT "fk_package_logs_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_package_logs_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"package_logs"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "package_logs" ADD CONSTRAINT "fk_package_logs_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_package_logs_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"package_logs"'::regclass AND c.contype = 'f' AND a.attname = 'received_by') THEN RETURN; END IF;
    ALTER TABLE "package_logs" ADD CONSTRAINT "fk_package_logs_received_by" FOREIGN KEY ("received_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_package_logs_received_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"package_logs"'::regclass AND c.contype = 'f' AND a.attname = 'collected_by') THEN RETURN; END IF;
    ALTER TABLE "package_logs" ADD CONSTRAINT "fk_package_logs_collected_by" FOREIGN KEY ("collected_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_package_logs_collected_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"pg_properties"'::regclass AND c.contype = 'f' AND a.attname = 'owner_id') THEN RETURN; END IF;
    ALTER TABLE "pg_properties" ADD CONSTRAINT "fk_pg_properties_owner_id" FOREIGN KEY ("owner_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_pg_properties_owner_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"poll_votes"'::regclass AND c.contype = 'f' AND a.attname = 'poll_id') THEN RETURN; END IF;
    ALTER TABLE "poll_votes" ADD CONSTRAINT "fk_poll_votes_poll_id" FOREIGN KEY ("poll_id") REFERENCES "polls" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_poll_votes_poll_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"poll_votes"'::regclass AND c.contype = 'f' AND a.attname = 'user_id') THEN RETURN; END IF;
    ALTER TABLE "poll_votes" ADD CONSTRAINT "fk_poll_votes_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_poll_votes_user_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"polls"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "polls" ADD CONSTRAINT "fk_polls_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_polls_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"polls"'::regclass AND c.contype = 'f' AND a.attname = 'created_by') THEN RETURN; END IF;
    ALTER TABLE "polls" ADD CONSTRAINT "fk_polls_created_by" FOREIGN KEY ("created_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_polls_created_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"procurement_requests"'::regclass AND c.contype = 'f' AND a.attname = 'inventory_item_id') THEN RETURN; END IF;
    ALTER TABLE "procurement_requests" ADD CONSTRAINT "fk_procurement_requests_inventory_item_id" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_procurement_requests_inventory_item_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"procurement_requests"'::regclass AND c.contype = 'f' AND a.attname = 'requested_by') THEN RETURN; END IF;
    ALTER TABLE "procurement_requests" ADD CONSTRAINT "fk_procurement_requests_requested_by" FOREIGN KEY ("requested_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_procurement_requests_requested_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"procurement_requests"'::regclass AND c.contype = 'f' AND a.attname = 'approved_by') THEN RETURN; END IF;
    ALTER TABLE "procurement_requests" ADD CONSTRAINT "fk_procurement_requests_approved_by" FOREIGN KEY ("approved_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_procurement_requests_approved_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"property_settings"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "property_settings" ADD CONSTRAINT "fk_property_settings_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_property_settings_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"rent_invoices"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "rent_invoices" ADD CONSTRAINT "fk_rent_invoices_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_rent_invoices_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"rent_invoices"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "rent_invoices" ADD CONSTRAINT "fk_rent_invoices_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_rent_invoices_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"rent_payments"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "rent_payments" ADD CONSTRAINT "fk_rent_payments_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_rent_payments_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"rent_payments"'::regclass AND c.contype = 'f' AND a.attname = 'invoice_id') THEN RETURN; END IF;
    ALTER TABLE "rent_payments" ADD CONSTRAINT "fk_rent_payments_invoice_id" FOREIGN KEY ("invoice_id") REFERENCES "rent_invoices" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_rent_payments_invoice_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"rent_payments"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "rent_payments" ADD CONSTRAINT "fk_rent_payments_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_rent_payments_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"rent_payments"'::regclass AND c.contype = 'f' AND a.attname = 'collected_by') THEN RETURN; END IF;
    ALTER TABLE "rent_payments" ADD CONSTRAINT "fk_rent_payments_collected_by" FOREIGN KEY ("collected_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_rent_payments_collected_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_activity_logs"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "resident_activity_logs" ADD CONSTRAINT "fk_resident_activity_logs_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_activity_logs_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_activity_logs"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "resident_activity_logs" ADD CONSTRAINT "fk_resident_activity_logs_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_activity_logs_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_documents"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "resident_documents" ADD CONSTRAINT "fk_resident_documents_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_documents_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_documents"'::regclass AND c.contype = 'f' AND a.attname = 'verified_by') THEN RETURN; END IF;
    ALTER TABLE "resident_documents" ADD CONSTRAINT "fk_resident_documents_verified_by" FOREIGN KEY ("verified_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_documents_verified_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_meal_plans"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "resident_meal_plans" ADD CONSTRAINT "fk_resident_meal_plans_resident_id" FOREIGN KEY ("resident_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_meal_plans_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_meal_plans"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "resident_meal_plans" ADD CONSTRAINT "fk_resident_meal_plans_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_meal_plans_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_meal_plans"'::regclass AND c.contype = 'f' AND a.attname = 'meal_plan_id') THEN RETURN; END IF;
    ALTER TABLE "resident_meal_plans" ADD CONSTRAINT "fk_resident_meal_plans_meal_plan_id" FOREIGN KEY ("meal_plan_id") REFERENCES "meal_plans" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_meal_plans_meal_plan_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_profiles"'::regclass AND c.contype = 'f' AND a.attname = 'user_id') THEN RETURN; END IF;
    ALTER TABLE "resident_profiles" ADD CONSTRAINT "fk_resident_profiles_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_profiles_user_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_profiles"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "resident_profiles" ADD CONSTRAINT "fk_resident_profiles_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_profiles_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"resident_profiles"'::regclass AND c.contype = 'f' AND a.attname = 'room_id') THEN RETURN; END IF;
    ALTER TABLE "resident_profiles" ADD CONSTRAINT "fk_resident_profiles_room_id" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_resident_profiles_room_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"room_electricity_bills"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "room_electricity_bills" ADD CONSTRAINT "fk_room_electricity_bills_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_room_electricity_bills_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"room_electricity_bills"'::regclass AND c.contype = 'f' AND a.attname = 'room_id') THEN RETURN; END IF;
    ALTER TABLE "room_electricity_bills" ADD CONSTRAINT "fk_room_electricity_bills_room_id" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_room_electricity_bills_room_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"rooms"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "rooms" ADD CONSTRAINT "fk_rooms_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_rooms_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"security_deposits"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "security_deposits" ADD CONSTRAINT "fk_security_deposits_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_security_deposits_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"security_deposits"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "security_deposits" ADD CONSTRAINT "fk_security_deposits_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_security_deposits_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"sos_events"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "sos_events" ADD CONSTRAINT "fk_sos_events_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_sos_events_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"sos_events"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "sos_events" ADD CONSTRAINT "fk_sos_events_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_sos_events_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"sos_events"'::regclass AND c.contype = 'f' AND a.attname = 'raised_by') THEN RETURN; END IF;
    ALTER TABLE "sos_events" ADD CONSTRAINT "fk_sos_events_raised_by" FOREIGN KEY ("raised_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_sos_events_raised_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"sos_events"'::regclass AND c.contype = 'f' AND a.attname = 'acknowledged_by') THEN RETURN; END IF;
    ALTER TABLE "sos_events" ADD CONSTRAINT "fk_sos_events_acknowledged_by" FOREIGN KEY ("acknowledged_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_sos_events_acknowledged_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"sos_events"'::regclass AND c.contype = 'f' AND a.attname = 'resolved_by') THEN RETURN; END IF;
    ALTER TABLE "sos_events" ADD CONSTRAINT "fk_sos_events_resolved_by" FOREIGN KEY ("resolved_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_sos_events_resolved_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_attendance"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "staff_attendance" ADD CONSTRAINT "fk_staff_attendance_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_attendance_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_attendance"'::regclass AND c.contype = 'f' AND a.attname = 'staff_id') THEN RETURN; END IF;
    ALTER TABLE "staff_attendance" ADD CONSTRAINT "fk_staff_attendance_staff_id" FOREIGN KEY ("staff_id") REFERENCES "staff_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_attendance_staff_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_attendance"'::regclass AND c.contype = 'f' AND a.attname = 'marked_by') THEN RETURN; END IF;
    ALTER TABLE "staff_attendance" ADD CONSTRAINT "fk_staff_attendance_marked_by" FOREIGN KEY ("marked_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_attendance_marked_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_documents"'::regclass AND c.contype = 'f' AND a.attname = 'staff_id') THEN RETURN; END IF;
    ALTER TABLE "staff_documents" ADD CONSTRAINT "fk_staff_documents_staff_id" FOREIGN KEY ("staff_id") REFERENCES "staff_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_documents_staff_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_leaves"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "staff_leaves" ADD CONSTRAINT "fk_staff_leaves_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_leaves_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_leaves"'::regclass AND c.contype = 'f' AND a.attname = 'staff_id') THEN RETURN; END IF;
    ALTER TABLE "staff_leaves" ADD CONSTRAINT "fk_staff_leaves_staff_id" FOREIGN KEY ("staff_id") REFERENCES "staff_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_leaves_staff_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_leaves"'::regclass AND c.contype = 'f' AND a.attname = 'decided_by') THEN RETURN; END IF;
    ALTER TABLE "staff_leaves" ADD CONSTRAINT "fk_staff_leaves_decided_by" FOREIGN KEY ("decided_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_leaves_decided_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_profiles"'::regclass AND c.contype = 'f' AND a.attname = 'user_id') THEN RETURN; END IF;
    ALTER TABLE "staff_profiles" ADD CONSTRAINT "fk_staff_profiles_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_profiles_user_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_profiles"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "staff_profiles" ADD CONSTRAINT "fk_staff_profiles_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_profiles_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_salary_payments"'::regclass AND c.contype = 'f' AND a.attname = 'staff_id') THEN RETURN; END IF;
    ALTER TABLE "staff_salary_payments" ADD CONSTRAINT "fk_staff_salary_payments_staff_id" FOREIGN KEY ("staff_id") REFERENCES "staff_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_salary_payments_staff_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_tasks"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "staff_tasks" ADD CONSTRAINT "fk_staff_tasks_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_tasks_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_tasks"'::regclass AND c.contype = 'f' AND a.attname = 'staff_id') THEN RETURN; END IF;
    ALTER TABLE "staff_tasks" ADD CONSTRAINT "fk_staff_tasks_staff_id" FOREIGN KEY ("staff_id") REFERENCES "staff_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_tasks_staff_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_tasks"'::regclass AND c.contype = 'f' AND a.attname = 'assigned_by') THEN RETURN; END IF;
    ALTER TABLE "staff_tasks" ADD CONSTRAINT "fk_staff_tasks_assigned_by" FOREIGN KEY ("assigned_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_tasks_assigned_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"staff_tasks"'::regclass AND c.contype = 'f' AND a.attname = 'verified_by') THEN RETURN; END IF;
    ALTER TABLE "staff_tasks" ADD CONSTRAINT "fk_staff_tasks_verified_by" FOREIGN KEY ("verified_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_staff_tasks_verified_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"stock_ledger_entries"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "stock_ledger_entries" ADD CONSTRAINT "fk_stock_ledger_entries_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_stock_ledger_entries_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"stock_ledger_entries"'::regclass AND c.contype = 'f' AND a.attname = 'inventory_item_id') THEN RETURN; END IF;
    ALTER TABLE "stock_ledger_entries" ADD CONSTRAINT "fk_stock_ledger_entries_inventory_item_id" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_stock_ledger_entries_inventory_item_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"stock_ledger_entries"'::regclass AND c.contype = 'f' AND a.attname = 'created_by') THEN RETURN; END IF;
    ALTER TABLE "stock_ledger_entries" ADD CONSTRAINT "fk_stock_ledger_entries_created_by" FOREIGN KEY ("created_by") REFERENCES "users" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_stock_ledger_entries_created_by: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"user_device_tokens"'::regclass AND c.contype = 'f' AND a.attname = 'user_id') THEN RETURN; END IF;
    ALTER TABLE "user_device_tokens" ADD CONSTRAINT "fk_user_device_tokens_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_user_device_tokens_user_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"users"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "users" ADD CONSTRAINT "fk_users_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_users_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"vendor_contacts"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "vendor_contacts" ADD CONSTRAINT "fk_vendor_contacts_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_vendor_contacts_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"visitor_logs"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "visitor_logs" ADD CONSTRAINT "fk_visitor_logs_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_visitor_logs_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"visitor_logs"'::regclass AND c.contype = 'f' AND a.attname = 'resident_id') THEN RETURN; END IF;
    ALTER TABLE "visitor_logs" ADD CONSTRAINT "fk_visitor_logs_resident_id" FOREIGN KEY ("resident_id") REFERENCES "resident_profiles" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_visitor_logs_resident_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"weekly_cleaning_schedules"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "weekly_cleaning_schedules" ADD CONSTRAINT "fk_weekly_cleaning_schedules_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_weekly_cleaning_schedules_pg_id: %', SQLERRM;
END $$;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.conrelid = '"weekly_food_menus"'::regclass AND c.contype = 'f' AND a.attname = 'pg_id') THEN RETURN; END IF;
    ALTER TABLE "weekly_food_menus" ADD CONSTRAINT "fk_weekly_food_menus_pg_id" FOREIGN KEY ("pg_id") REFERENCES "pg_properties" ("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN OTHERS THEN
    RAISE NOTICE 'skipped FK fk_weekly_food_menus_pg_id: %', SQLERRM;
END $$;

-- 5. Legacy plaintext password column (removed from code;
--    force password resets if it ever held real passwords).
ALTER TABLE "users" DROP COLUMN IF EXISTS "plain_password";

COMMIT;
