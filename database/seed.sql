-- ============================================================================
-- Hotel Management System - Sample Seed Data
-- Compatible with MySQL 8.0+ and TiDB Cloud Starter
--
-- IMPORTANT:
-- The `users` table is intentionally left EMPTY so you can test the
-- "First Admin Sign Up" flow in Stage 2 & 3.
-- ============================================================================

SET NAMES utf8mb4;

-- ============================================================================
-- 1. DEFAULT HOTEL SETTINGS
-- ============================================================================
INSERT INTO settings (
  id, hotel_name_en, hotel_name_km, address_en, address_km,
  phone, email, website, tax_rate, usd_to_khr_rate,
  check_in_time, check_out_time, invoice_prefix, booking_prefix,
  receipt_footer_en, receipt_footer_km
) VALUES (
  1,
  'Angkor Grand Hotel',
  'សណ្ឋាគារ អង្គរ ហ្គ្រេន',
  'No. 123, Norodom Blvd, Phnom Penh, Cambodia',
  'ផ្ទះលេខ ១២៣ មហាវិថីនរោត្តម រាជធានីភ្នំពេញ កម្ពុជា',
  '+855 23 999 888',
  'info@angkorgrandhotel.com',
  'https://angkorgrandhotel.com',
  10.00,
  4100.00,
  '14:00:00',
  '12:00:00',
  'INV',
  'BK',
  'Thank you for staying with us! We hope to welcome you back soon.',
  'សូមអរគុណសម្រាប់ការស្នាក់នៅជាមួយយើងខ្ញុំ! សង្ឃឹមថានឹងបានទទួលស្វាគមន៍លោកអ្នកម្តងទៀត។'
) ON DUPLICATE KEY UPDATE id = id;

-- ============================================================================
-- 2. ROOM TYPES
-- ============================================================================
INSERT INTO room_types (
  id, name_en, name_km, description_en, description_km,
  base_price_usd, max_guests, amenities
) VALUES
(
  1,
  'Standard Room',
  'បន្ទប់ស្តង់ដារ',
  'Cozy room with queen bed, free Wi-Fi, air conditioning, and city view.',
  'បន្ទប់ផាសុកភាព មានគ្រែ Queen វ៉ាយហ្វាយឥតគិតថ្លៃ ម៉ាស៊ីនត្រជាក់ និងទេសភាពទីក្រុង។',
  35.00,
  2,
  JSON_ARRAY('wifi', 'ac', 'tv', 'hot_water', 'mini_fridge')
),
(
  2,
  'Deluxe Twin',
  'បន្ទប់ឌីឡាក់ គ្រែពីរ',
  'Spacious room with two single beds, work desk, and balcony.',
  'បន្ទប់ធំទូលាយ មានគ្រែទោលពីរ តុធ្វើការ និងយ៉រផ្ទាល់ខ្លួន។',
  55.00,
  2,
  JSON_ARRAY('wifi', 'ac', 'tv', 'hot_water', 'mini_fridge', 'balcony', 'desk')
),
(
  3,
  'Deluxe King',
  'បន្ទប់ឌីឡាក់ គ្រែធំ',
  'Elegant room with king bed, bathtub, complimentary breakfast, and balcony.',
  'បន្ទប់ប្រណិត មានគ្រែ King អាងងូតទឹក អាហារពេលព្រឹកឥតគិតថ្លៃ និងយ៉រ។',
  65.00,
  2,
  JSON_ARRAY('wifi', 'ac', 'tv', 'bathtub', 'mini_fridge', 'balcony', 'breakfast')
),
(
  4,
  'Family Suite',
  'បន្ទប់គ្រួសារ',
  'Large suite with two queen beds, living area, perfect for families.',
  'បន្ទប់ធំទូលាយសម្រាប់គ្រួសារ មានគ្រែ Queen ពីរ និងកន្លែងទទួលភ្ញៀវ។',
  110.00,
  4,
  JSON_ARRAY('wifi', 'ac', 'tv', 'bathtub', 'mini_fridge', 'living_room', 'breakfast', 'sofa')
),
(
  5,
  'Executive Suite',
  'បន្ទប់ប្រណិតជាន់ខ្ពស់',
  'Luxury top-floor suite with panoramic view, king bed, and lounge access.',
  'បន្ទប់ប្រណិតបំផុតនៅជាន់លើ មានទេសភាពទីក្រុងធំទូលាយ គ្រែ King និងសេវាពិសេស។',
  160.00,
  3,
  JSON_ARRAY('wifi', 'ac', 'tv', 'bathtub', 'jacuzzi', 'mini_bar', 'balcony', 'breakfast', 'lounge')
)
ON DUPLICATE KEY UPDATE id = id;

-- ============================================================================
-- 3. ROOMS (12 sample rooms across 3 floors)
-- ============================================================================
INSERT INTO rooms (id, room_number, floor, room_type_id, price_usd, status, notes) VALUES
(1,  '101', 1, 1, NULL,   'available',   'Near lobby'),
(2,  '102', 1, 1, NULL,   'occupied',    'Quiet side'),
(3,  '103', 1, 1, 38.00,  'available',   'Corner window'),
(4,  '104', 1, 2, NULL,   'cleaning',    'Check-out this morning'),
(5,  '201', 2, 2, NULL,   'available',   'Pool view'),
(6,  '202', 2, 3, NULL,   'reserved',    'VIP guest arriving'),
(7,  '203', 2, 3, NULL,   'occupied',    NULL),
(8,  '204', 2, 3, 70.00,  'available',   'Extra quiet corner room'),
(9,  '301', 3, 4, NULL,   'available',   'Connecting door available'),
(10, '302', 3, 4, NULL,   'maintenance', 'AC filter replacement'),
(11, '303', 3, 5, NULL,   'available',   'Panoramic city view'),
(12, '304', 3, 5, 175.00, 'available',   'Honeymoon suite')
ON DUPLICATE KEY UPDATE id = id;

-- ============================================================================
-- 4. EXTRA SERVICES CATALOG
-- ============================================================================
INSERT INTO services (id, name_en, name_km, category, description, price_usd) VALUES
(1, 'Breakfast Buffet',          'អាហារពេលព្រឹកប៊ូហ្វេ',   'food',      'Khmer & Western breakfast buffet',      8.00),
(2, 'Khmer Amok Dinner',         'អាម៉ុកត្រីអាហារពេលល្ងាច', 'food',      'Traditional Cambodian fish amok set',  12.00),
(3, 'Fresh Coconut Juice',       'ទឹកដូងស្រស់',             'beverage',  'Chilled young coconut',                 2.50),
(4, 'Iced Coffee (Cambodian)',   'កាហ្វេទឹកដោះគោទឹកកក',      'beverage',  'Sweetened iced coffee',                 2.00),
(5, 'Laundry (Per Kg)',          'សេវាបោកអ៊ុត (ក្នុង ១ គីឡូ)', 'laundry',   'Wash, dry, and fold service',           3.00),
(6, 'Express Ironing (Per Item)','អ៊ុតសំលៀកបំពាក់រហ័ស',      'laundry',   'Same-day ironing per garment',          1.50),
(7, 'Traditional Khmer Massage', 'ម៉ាស្សាខ្មែរបុរាណ (១ ម៉ោង)', 'spa',       '60-minute full body massage',          20.00),
(8, 'Airport Pickup (Car)',      'ឡានទទួលពីព្រលានយន្តហោះ',  'transport', 'Private sedan from airport to hotel',  18.00),
(9, 'Extra Bed',                 'គ្រែបន្ថែម',               'other',     'Foldable single bed with linens',      15.00)
ON DUPLICATE KEY UPDATE id = id;

-- ============================================================================
-- 5. SAMPLE GUESTS
-- ============================================================================
INSERT INTO guests (id, full_name, gender, phone, email, nationality, id_type, id_number, address) VALUES
(1, 'Sok Dara',       'male',   '012 345 678', 'dara.sok@example.com',    'Cambodian', 'national_id', '010234567',  'Phnom Penh, Cambodia'),
(2, 'Chan Sreymom',   'female', '098 765 432', 'sreymom.c@example.com',   'Cambodian', 'national_id', '020987654',  'Siem Reap, Cambodia'),
(3, 'David Johnson',  'male',   '+1 415 555 0192', 'david.j@example.com', 'American',  'passport',    'A12345678',  'San Francisco, USA'),
(4, 'Yuki Tanaka',    'female', '+81 90 1234 5678', 'yuki.t@example.com', 'Japanese',  'passport',    'TK9876543',  'Tokyo, Japan'),
(5, 'Vannak Pich',    'male',   '016 555 222', 'vannak.p@example.com',    'Cambodian', 'national_id', '030445566',  'Battambang, Cambodia')
ON DUPLICATE KEY UPDATE id = id;

-- ============================================================================
-- 6. SAMPLE BOOKINGS (Dynamic dates relative to CURDATE() for demo dashboard)
-- ============================================================================
INSERT INTO bookings (
  id, booking_code, guest_id, room_id, check_in_date, check_out_date,
  actual_check_in, adults, children, status, nightly_rate_usd, total_nights, special_requests
) VALUES
(
  1, 'BK-20260001', 1, 2,
  DATE_SUB(CURDATE(), INTERVAL 1 DAY),
  DATE_ADD(CURDATE(), INTERVAL 2 DAY),
  DATE_SUB(NOW(), INTERVAL 1 DAY),
  2, 0, 'checked_in', 35.00, 3, 'Extra pillows'
),
(
  2, 'BK-20260002', 3, 7,
  CURDATE(),
  DATE_ADD(CURDATE(), INTERVAL 4 DAY),
  NOW(),
  2, 0, 'checked_in', 65.00, 4, 'Late checkout requested'
),
(
  3, 'BK-20260003', 4, 6,
  CURDATE(),
  DATE_ADD(CURDATE(), INTERVAL 3 DAY),
  NULL,
  2, 1, 'confirmed', 65.00, 3, 'Airport pickup'
),
(
  4, 'BK-20260004', 2, 1,
  DATE_SUB(CURDATE(), INTERVAL 5 DAY),
  DATE_SUB(CURDATE(), INTERVAL 2 DAY),
  DATE_SUB(NOW(), INTERVAL 5 DAY),
  1, 0, 'checked_out', 35.00, 3, NULL
)
ON DUPLICATE KEY UPDATE id = id;

-- ============================================================================
-- 7. SAMPLE BOOKING SERVICES
-- ============================================================================
INSERT INTO booking_services (
  id, booking_id, service_id, service_name_en, service_name_km,
  quantity, unit_price_usd, total_price_usd, notes
) VALUES
(1, 1, 1, 'Breakfast Buffet', 'អាហារពេលព្រឹកប៊ូហ្វេ', 2, 8.00, 16.00, 'Day 1 breakfast'),
(2, 2, 8, 'Airport Pickup (Car)', 'ឡានទទួលពីព្រលានយន្តហោះ', 1, 18.00, 18.00, 'Flight NH817'),
(3, 4, 5, 'Laundry (Per Kg)', 'សេវាបោកអ៊ុត (ក្នុង ១ គីឡូ)', 2, 3.00, 6.00, NULL)
ON DUPLICATE KEY UPDATE id = id;

-- ============================================================================
-- 8. SAMPLE INVOICE & PAYMENT (For the completed booking #4)
-- ============================================================================
INSERT INTO invoices (
  id, invoice_number, booking_id, guest_id,
  subtotal_room_usd, subtotal_services_usd, discount_usd,
  tax_rate, tax_amount_usd, total_usd, exchange_rate, total_khr,
  paid_usd, status, notes
) VALUES (
  1, 'INV-20260001', 4, 2,
  105.00, 6.00, 0.00,
  10.00, 11.10, 122.10, 4100.00, 500610,
  122.10, 'paid', 'Settled at checkout'
) ON DUPLICATE KEY UPDATE id = id;

INSERT INTO payments (
  id, invoice_id, amount, currency, exchange_rate, amount_usd_equivalent,
  payment_method, reference_number, notes
) VALUES (
  1, 1, 122.10, 'USD', 4100.00, 122.10,
  'aba_khqr', 'ABA-99887766', 'Paid via KHQR'
) ON DUPLICATE KEY UPDATE id = id;

-- ============================================================================
-- 9. SAMPLE HOUSEKEEPING & MAINTENANCE TASKS
-- ============================================================================
INSERT INTO housekeeping_tasks (
  id, room_id, assigned_to, task_type, priority, status, description, scheduled_date
) VALUES
(1, 4,  NULL, 'cleaning',    'high',   'in_progress', 'Full room cleaning after checkout', CURDATE()),
(2, 10, NULL, 'maintenance', 'urgent', 'pending',     'Replace AC air filter and inspect cooling', CURDATE()),
(3, 6,  NULL, 'inspection',  'medium', 'pending',     'Pre-arrival inspection for VIP guest', CURDATE())
ON DUPLICATE KEY UPDATE id = id;
