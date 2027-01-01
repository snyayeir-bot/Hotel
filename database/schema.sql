-- ============================================================================
-- Hotel Management System - Database Schema
-- Compatible with MySQL 8.0+ and TiDB Cloud Starter
-- NO stored procedures, NO triggers, NO events
-- Charset: utf8mb4 (Full Khmer Unicode support)
-- ============================================================================

-- Note: On TiDB Cloud Starter, create/select your database (e.g. hotel_db)
-- in the console or uncomment the lines below if running locally:
-- CREATE DATABASE IF NOT EXISTS hotel_db
--   CHARACTER SET utf8mb4
--   COLLATE utf8mb4_unicode_ci;
-- USE hotel_db;

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- ============================================================================
-- 1. SETTINGS (Hotel info, Tax, Exchange Rate)
-- ============================================================================
CREATE TABLE IF NOT EXISTS settings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  hotel_name_en VARCHAR(150) NOT NULL DEFAULT 'Angkor Grand Hotel',
  hotel_name_km VARCHAR(150) NOT NULL DEFAULT 'សណ្ឋាគារ អង្គរ ហ្គ្រេន',
  logo_url VARCHAR(500) DEFAULT NULL,
  logo_public_id VARCHAR(255) DEFAULT NULL,
  address_en VARCHAR(255) DEFAULT 'Phnom Penh, Cambodia',
  address_km VARCHAR(255) DEFAULT 'រាជធានីភ្នំពេញ ប្រទេសកម្ពុជា',
  phone VARCHAR(50) DEFAULT NULL,
  email VARCHAR(120) DEFAULT NULL,
  website VARCHAR(255) DEFAULT NULL,
  tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 10.00 COMMENT 'VAT percentage e.g. 10.00 = 10%',
  usd_to_khr_rate DECIMAL(10, 2) NOT NULL DEFAULT 4100.00 COMMENT 'Exchange rate: 1 USD = X KHR',
  check_in_time TIME NOT NULL DEFAULT '14:00:00',
  check_out_time TIME NOT NULL DEFAULT '12:00:00',
  invoice_prefix VARCHAR(20) NOT NULL DEFAULT 'INV',
  booking_prefix VARCHAR(20) NOT NULL DEFAULT 'BK',
  receipt_footer_en VARCHAR(255) DEFAULT 'Thank you for staying with us!',
  receipt_footer_km VARCHAR(255) DEFAULT 'សូមអរគុណសម្រាប់ការស្នាក់នៅជាមួយយើងខ្ញុំ!',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. USERS (Admin & Staff Accounts)
-- First user signs up as Admin via app; after that Admin creates staff accounts.
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  username VARCHAR(60) NOT NULL,
  email VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(30) DEFAULT NULL,
  role ENUM('admin', 'manager', 'receptionist', 'housekeeping') NOT NULL DEFAULT 'receptionist',
  avatar_url VARCHAR(500) DEFAULT NULL,
  avatar_public_id VARCHAR(255) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role),
  KEY idx_users_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. ROOM TYPES (Standard, Deluxe, Suite, etc.)
-- ============================================================================
CREATE TABLE IF NOT EXISTS room_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name_en VARCHAR(100) NOT NULL,
  name_km VARCHAR(100) NOT NULL,
  description_en TEXT DEFAULT NULL,
  description_km TEXT DEFAULT NULL,
  base_price_usd DECIMAL(10, 2) NOT NULL,
  max_guests TINYINT UNSIGNED NOT NULL DEFAULT 2,
  amenities JSON DEFAULT NULL COMMENT 'Array of amenity keys e.g. ["wifi","ac","tv"]',
  image_url VARCHAR(500) DEFAULT NULL,
  image_public_id VARCHAR(255) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_room_types_name_en (name_en),
  KEY idx_room_types_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 4. ROOMS (Physical Hotel Rooms)
-- ============================================================================
CREATE TABLE IF NOT EXISTS rooms (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  room_number VARCHAR(20) NOT NULL,
  floor INT NOT NULL DEFAULT 1,
  room_type_id INT UNSIGNED NOT NULL,
  price_usd DECIMAL(10, 2) DEFAULT NULL COMMENT 'Optional override of room_types.base_price_usd',
  status ENUM('available', 'occupied', 'reserved', 'cleaning', 'maintenance') NOT NULL DEFAULT 'available',
  image_url VARCHAR(500) DEFAULT NULL,
  image_public_id VARCHAR(255) DEFAULT NULL,
  notes VARCHAR(255) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rooms_number (room_number),
  KEY idx_rooms_type (room_type_id),
  KEY idx_rooms_status (status),
  KEY idx_rooms_floor (floor),
  CONSTRAINT fk_rooms_room_type
    FOREIGN KEY (room_type_id) REFERENCES room_types (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 5. GUESTS (Customer Profiles)
-- ============================================================================
CREATE TABLE IF NOT EXISTS guests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  gender ENUM('male', 'female', 'other') DEFAULT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(120) DEFAULT NULL,
  nationality VARCHAR(80) DEFAULT 'Cambodian',
  id_type ENUM('national_id', 'passport', 'driver_license', 'other') NOT NULL DEFAULT 'national_id',
  id_number VARCHAR(60) DEFAULT NULL,
  address VARCHAR(255) DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_guests_name (full_name),
  KEY idx_guests_phone (phone),
  KEY idx_guests_id_number (id_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 6. BOOKINGS (Reservations & Check-in / Check-out)
-- Double-booking prevention is enforced in backend transactions using
-- idx_bookings_overlap (room_id, status, check_in_date, check_out_date).
-- ============================================================================
CREATE TABLE IF NOT EXISTS bookings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_code VARCHAR(30) NOT NULL,
  guest_id INT UNSIGNED NOT NULL,
  room_id INT UNSIGNED NOT NULL,
  check_in_date DATE NOT NULL,
  check_out_date DATE NOT NULL,
  actual_check_in DATETIME DEFAULT NULL,
  actual_check_out DATETIME DEFAULT NULL,
  adults TINYINT UNSIGNED NOT NULL DEFAULT 1,
  children TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show') NOT NULL DEFAULT 'confirmed',
  nightly_rate_usd DECIMAL(10, 2) NOT NULL,
  total_nights INT UNSIGNED NOT NULL DEFAULT 1,
  special_requests TEXT DEFAULT NULL,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bookings_code (booking_code),
  KEY idx_bookings_guest (guest_id),
  KEY idx_bookings_overlap (room_id, status, check_in_date, check_out_date),
  KEY idx_bookings_dates (check_in_date, check_out_date),
  KEY idx_bookings_status (status),
  CONSTRAINT fk_bookings_guest
    FOREIGN KEY (guest_id) REFERENCES guests (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_bookings_room
    FOREIGN KEY (room_id) REFERENCES rooms (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_bookings_created_by
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 7. SERVICES (Extra Service Catalog: Food, Laundry, Spa, Transport, etc.)
-- ============================================================================
CREATE TABLE IF NOT EXISTS services (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name_en VARCHAR(120) NOT NULL,
  name_km VARCHAR(120) NOT NULL,
  category ENUM('food', 'beverage', 'laundry', 'spa', 'transport', 'other') NOT NULL DEFAULT 'other',
  description VARCHAR(255) DEFAULT NULL,
  price_usd DECIMAL(10, 2) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_services_category (category),
  KEY idx_services_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 8. BOOKING SERVICES (Extra Services Used During a Stay)
-- ============================================================================
CREATE TABLE IF NOT EXISTS booking_services (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id INT UNSIGNED NOT NULL,
  service_id INT UNSIGNED DEFAULT NULL,
  service_name_en VARCHAR(120) NOT NULL,
  service_name_km VARCHAR(120) NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  unit_price_usd DECIMAL(10, 2) NOT NULL,
  total_price_usd DECIMAL(10, 2) NOT NULL,
  notes VARCHAR(255) DEFAULT NULL,
  ordered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INT UNSIGNED DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_booking_services_booking (booking_id),
  KEY idx_booking_services_service (service_id),
  CONSTRAINT fk_bs_booking
    FOREIGN KEY (booking_id) REFERENCES bookings (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_bs_service
    FOREIGN KEY (service_id) REFERENCES services (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_bs_created_by
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 9. INVOICES (Billing Summary in USD & KHR)
-- ============================================================================
CREATE TABLE IF NOT EXISTS invoices (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  invoice_number VARCHAR(30) NOT NULL,
  booking_id INT UNSIGNED NOT NULL,
  guest_id INT UNSIGNED NOT NULL,
  subtotal_room_usd DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  subtotal_services_usd DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  discount_usd DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  tax_amount_usd DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_usd DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  exchange_rate DECIMAL(10, 2) NOT NULL DEFAULT 4100.00,
  total_khr DECIMAL(14, 0) NOT NULL DEFAULT 0,
  paid_usd DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  status ENUM('unpaid', 'partial', 'paid', 'void') NOT NULL DEFAULT 'unpaid',
  issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notes VARCHAR(255) DEFAULT NULL,
  created_by INT UNSIGNED DEFAULT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_invoices_number (invoice_number),
  UNIQUE KEY uq_invoices_booking (booking_id),
  KEY idx_invoices_guest (guest_id),
  KEY idx_invoices_status (status),
  KEY idx_invoices_issued (issued_at),
  CONSTRAINT fk_invoices_booking
    FOREIGN KEY (booking_id) REFERENCES bookings (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_invoices_guest
    FOREIGN KEY (guest_id) REFERENCES guests (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_invoices_created_by
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 10. PAYMENTS (Multi-currency Payments: USD and KHR)
-- ============================================================================
CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  invoice_id INT UNSIGNED NOT NULL,
  amount DECIMAL(14, 2) NOT NULL,
  currency ENUM('USD', 'KHR') NOT NULL DEFAULT 'USD',
  exchange_rate DECIMAL(10, 2) NOT NULL DEFAULT 4100.00,
  amount_usd_equivalent DECIMAL(10, 2) NOT NULL,
  payment_method ENUM('cash', 'aba_khqr', 'credit_card', 'bank_transfer', 'other') NOT NULL DEFAULT 'cash',
  reference_number VARCHAR(100) DEFAULT NULL,
  paid_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  received_by INT UNSIGNED DEFAULT NULL,
  notes VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_payments_invoice (invoice_id),
  KEY idx_payments_paid_at (paid_at),
  KEY idx_payments_method (payment_method),
  CONSTRAINT fk_payments_invoice
    FOREIGN KEY (invoice_id) REFERENCES invoices (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_payments_received_by
    FOREIGN KEY (received_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 11. HOUSEKEEPING & MAINTENANCE TASKS
-- ============================================================================
CREATE TABLE IF NOT EXISTS housekeeping_tasks (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  room_id INT UNSIGNED NOT NULL,
  assigned_to INT UNSIGNED DEFAULT NULL,
  task_type ENUM('cleaning', 'inspection', 'deep_clean', 'maintenance', 'repair') NOT NULL DEFAULT 'cleaning',
  priority ENUM('low', 'medium', 'high', 'urgent') NOT NULL DEFAULT 'medium',
  status ENUM('pending', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  description VARCHAR(255) NOT NULL,
  scheduled_date DATE NOT NULL,
  completed_at DATETIME DEFAULT NULL,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_hk_room (room_id),
  KEY idx_hk_assigned (assigned_to),
  KEY idx_hk_status (status),
  KEY idx_hk_scheduled (scheduled_date),
  CONSTRAINT fk_hk_room
    FOREIGN KEY (room_id) REFERENCES rooms (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_hk_assigned_to
    FOREIGN KEY (assigned_to) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_hk_created_by
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 12. ACTIVITY LOGS (Audit Trail)
-- ============================================================================
CREATE TABLE IF NOT EXISTS activity_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED DEFAULT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id INT UNSIGNED DEFAULT NULL,
  details JSON DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_logs_user (user_id),
  KEY idx_logs_entity (entity_type, entity_id),
  KEY idx_logs_created (created_at),
  CONSTRAINT fk_logs_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
