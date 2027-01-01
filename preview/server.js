/**
 * Angkor Grand — Hotel Management System (Instant Local Runner)
 * Zero-dependency server using Node.js v24 built-ins:
 *   node:http, node:crypto, node:fs, node:path, node:sqlite
 *
 * Production deployment code lives in /backend, /frontend, and /database.
 */

const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const PORT = Number(process.env.PORT) || 5173;
const DB_PATH = path.join(__dirname, 'hotel.db');
const PUBLIC_DIR = process.env.PUBLIC_DIR
  ? path.resolve(process.env.PUBLIC_DIR)
  : path.join(__dirname, 'public');
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

// ---------------------------------------------------------------------------
// Schema & Seed
// ---------------------------------------------------------------------------
function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY,
      hotel_name_en TEXT NOT NULL DEFAULT 'Angkor Grand Hotel',
      hotel_name_km TEXT NOT NULL DEFAULT 'សណ្ឋាគារ អង្គរ ហ្គ្រេន',
      address_en TEXT DEFAULT 'No. 123, Norodom Blvd, Phnom Penh, Cambodia',
      address_km TEXT DEFAULT 'ផ្ទះលេខ ១២៣ មហាវិថីនរោត្តម រាជធានីភ្នំពេញ កម្ពុជា',
      phone TEXT DEFAULT '+855 23 999 888',
      email TEXT DEFAULT 'info@angkorgrandhotel.com',
      tax_rate REAL NOT NULL DEFAULT 10.0,
      usd_to_khr_rate REAL NOT NULL DEFAULT 4100.0,
      check_in_time TEXT NOT NULL DEFAULT '14:00',
      check_out_time TEXT NOT NULL DEFAULT '12:00',
      invoice_prefix TEXT NOT NULL DEFAULT 'INV',
      booking_prefix TEXT NOT NULL DEFAULT 'BK',
      receipt_footer_en TEXT DEFAULT 'Thank you for staying with us!',
      receipt_footer_km TEXT DEFAULT 'សូមអរគុណសម្រាប់ការស្នាក់នៅជាមួយយើងខ្ញុំ!'
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL DEFAULT 'receptionist',
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS room_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_en TEXT NOT NULL UNIQUE,
      name_km TEXT NOT NULL,
      description_en TEXT,
      description_km TEXT,
      base_price_usd REAL NOT NULL,
      max_guests INTEGER NOT NULL DEFAULT 2,
      amenities TEXT DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_number TEXT NOT NULL UNIQUE,
      floor INTEGER NOT NULL DEFAULT 1,
      room_type_id INTEGER NOT NULL,
      price_usd REAL,
      status TEXT NOT NULL DEFAULT 'available',
      image_url TEXT,
      notes TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (room_type_id) REFERENCES room_types(id)
    );

    CREATE TABLE IF NOT EXISTS guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      gender TEXT DEFAULT 'male',
      phone TEXT NOT NULL,
      email TEXT,
      nationality TEXT DEFAULT 'Cambodian',
      id_type TEXT DEFAULT 'national_id',
      id_number TEXT,
      address TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT NOT NULL UNIQUE,
      guest_id INTEGER NOT NULL,
      room_id INTEGER NOT NULL,
      check_in_date TEXT NOT NULL,
      check_out_date TEXT NOT NULL,
      actual_check_in TEXT,
      actual_check_out TEXT,
      adults INTEGER NOT NULL DEFAULT 1,
      children INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'confirmed',
      nightly_rate_usd REAL NOT NULL,
      total_nights INTEGER NOT NULL DEFAULT 1,
      special_requests TEXT,
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (guest_id) REFERENCES guests(id),
      FOREIGN KEY (room_id) REFERENCES rooms(id)
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_en TEXT NOT NULL,
      name_km TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      description TEXT,
      price_usd REAL NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS booking_services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      service_id INTEGER,
      service_name_en TEXT NOT NULL,
      service_name_km TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price_usd REAL NOT NULL,
      total_price_usd REAL NOT NULL,
      notes TEXT,
      ordered_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      booking_id INTEGER NOT NULL UNIQUE,
      guest_id INTEGER NOT NULL,
      subtotal_room_usd REAL NOT NULL DEFAULT 0,
      subtotal_services_usd REAL NOT NULL DEFAULT 0,
      discount_usd REAL NOT NULL DEFAULT 0,
      tax_rate REAL NOT NULL DEFAULT 10,
      tax_amount_usd REAL NOT NULL DEFAULT 0,
      total_usd REAL NOT NULL DEFAULT 0,
      exchange_rate REAL NOT NULL DEFAULT 4100,
      total_khr INTEGER NOT NULL DEFAULT 0,
      paid_usd REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'unpaid',
      issued_at TEXT NOT NULL DEFAULT (datetime('now')),
      notes TEXT,
      FOREIGN KEY (booking_id) REFERENCES bookings(id),
      FOREIGN KEY (guest_id) REFERENCES guests(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      exchange_rate REAL NOT NULL DEFAULT 4100,
      amount_usd_equivalent REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cash',
      reference_number TEXT,
      paid_at TEXT NOT NULL DEFAULT (datetime('now')),
      received_by INTEGER,
      notes TEXT,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id)
    );

    CREATE TABLE IF NOT EXISTS housekeeping_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      assigned_to INTEGER,
      task_type TEXT NOT NULL DEFAULT 'cleaning',
      priority TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'pending',
      description TEXT NOT NULL,
      scheduled_date TEXT NOT NULL,
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (room_id) REFERENCES rooms(id)
    );
  `);

  const hasSettings = db.prepare('SELECT COUNT(*) AS c FROM settings').get().c > 0;
  if (!hasSettings) {
    db.prepare(`INSERT INTO settings (id) VALUES (1)`).run();
  }

  const hasRoomTypes = db.prepare('SELECT COUNT(*) AS c FROM room_types').get().c > 0;
  if (!hasRoomTypes) {
    const insertRT = db.prepare(
      `INSERT INTO room_types (name_en, name_km, description_en, description_km, base_price_usd, max_guests, amenities)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    insertRT.run('Standard Room', 'បន្ទប់ស្តង់ដារ', 'Cozy queen bed, free Wi-Fi, AC, city view.', 'បន្ទប់ផាសុកភាព គ្រែ Queen វ៉ាយហ្វាយ ម៉ាស៊ីនត្រជាក់។', 35, 2, JSON.stringify(['wifi', 'ac', 'tv', 'hot_water']));
    insertRT.run('Deluxe Twin', 'បន្ទប់ឌីឡាក់ គ្រែពីរ', 'Two single beds, work desk, and balcony.', 'គ្រែទោលពីរ តុធ្វើការ និងយ៉រផ្ទាល់ខ្លួន។', 55, 2, JSON.stringify(['wifi', 'ac', 'tv', 'balcony', 'desk']));
    insertRT.run('Deluxe King', 'បន្ទប់ឌីឡាក់ គ្រែធំ', 'King bed, bathtub, complimentary breakfast.', 'គ្រែ King អាងងូតទឹក អាហារពេលព្រឹកឥតគិតថ្លៃ។', 65, 2, JSON.stringify(['wifi', 'ac', 'bathtub', 'breakfast', 'balcony']));
    insertRT.run('Family Suite', 'បន្ទប់គ្រួសារ', 'Two queen beds, living area for families.', 'គ្រែ Queen ពីរ កន្លែងទទួលភ្ញៀវធំទូលាយ។', 110, 4, JSON.stringify(['wifi', 'ac', 'bathtub', 'living_room', 'breakfast']));
    insertRT.run('Executive Suite', 'បន្ទប់ប្រណិតជាន់ខ្ពស់', 'Top-floor panoramic suite with lounge access.', 'បន្ទប់ប្រណិតជាន់លើ ទេសភាពទីក្រុង និងសេវាពិសេស។', 160, 3, JSON.stringify(['wifi', 'ac', 'jacuzzi', 'mini_bar', 'breakfast', 'lounge']));

    const insertRoom = db.prepare(
      `INSERT INTO rooms (room_number, floor, room_type_id, price_usd, status, notes) VALUES (?, ?, ?, ?, ?, ?)`
    );
    const seedRooms = [
      ['101', 1, 1, null, 'available', 'Near lobby'],
      ['102', 1, 1, null, 'occupied', 'Quiet side'],
      ['103', 1, 1, 38, 'available', 'Corner window'],
      ['104', 1, 2, null, 'cleaning', 'Post checkout'],
      ['201', 2, 2, null, 'available', 'Pool view'],
      ['202', 2, 3, null, 'reserved', 'VIP arrival'],
      ['203', 2, 3, null, 'occupied', null],
      ['204', 2, 3, 70, 'available', 'Extra quiet'],
      ['301', 3, 4, null, 'available', 'Connecting door'],
      ['302', 3, 4, null, 'maintenance', 'AC filter check'],
      ['303', 3, 5, null, 'available', 'Panoramic view'],
      ['304', 3, 5, 175, 'available', 'Honeymoon suite'],
    ];
    for (const r of seedRooms) insertRoom.run(...r);

    const insertSvc = db.prepare(
      `INSERT INTO services (name_en, name_km, category, description, price_usd) VALUES (?, ?, ?, ?, ?)`
    );
    const seedSvcs = [
      ['Breakfast Buffet', 'អាហារពេលព្រឹកប៊ូហ្វេ', 'food', 'Khmer & Western breakfast', 8],
      ['Khmer Amok Dinner', 'អាម៉ុកត្រីអាហារពេលល្ងាច', 'food', 'Traditional Cambodian set', 12],
      ['Fresh Coconut Juice', 'ទឹកដូងស្រស់', 'beverage', 'Chilled young coconut', 2.5],
      ['Iced Coffee', 'កាហ្វេទឹកដោះគោទឹកកក', 'beverage', 'Cambodian iced coffee', 2],
      ['Laundry (Per Kg)', 'សេវាបោកអ៊ុត (១ គីឡូ)', 'laundry', 'Wash, dry & fold', 3],
      ['Khmer Massage (60m)', 'ម៉ាស្សាខ្មែរបុរាណ (១ ម៉ោង)', 'spa', 'Full body traditional massage', 20],
      ['Airport Pickup', 'ឡានទទួលពីព្រលានយន្តហោះ', 'transport', 'Private sedan transfer', 18],
      ['Extra Bed', 'គ្រែបន្ថែម', 'other', 'Foldable bed with linens', 15],
    ];
    for (const s of seedSvcs) insertSvc.run(...s);

    const insertGuest = db.prepare(
      `INSERT INTO guests (full_name, gender, phone, email, nationality, id_type, id_number, address) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertGuest.run('Sok Dara', 'male', '012 345 678', 'dara.sok@example.com', 'Cambodian', 'national_id', '010234567', 'Phnom Penh');
    insertGuest.run('Chan Sreymom', 'female', '098 765 432', 'sreymom@example.com', 'Cambodian', 'national_id', '020987654', 'Siem Reap');
    insertGuest.run('David Johnson', 'male', '+1 415 555 0192', 'david.j@example.com', 'American', 'passport', 'A12345678', 'San Francisco');
    insertGuest.run('Yuki Tanaka', 'female', '+81 90 1234 5678', 'yuki.t@example.com', 'Japanese', 'passport', 'TK9876543', 'Tokyo');

    const dateOffset = (days) => {
      const d = new Date();
      d.setDate(d.getDate() + days);
      return d.toISOString().slice(0, 10);
    };

    const insertBk = db.prepare(
      `INSERT INTO bookings (booking_code, guest_id, room_id, check_in_date, check_out_date, actual_check_in, adults, children, status, nightly_rate_usd, total_nights, special_requests)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertBk.run('BK-2612-1001', 1, 2, dateOffset(-1), dateOffset(2), dateOffset(-1) + ' 14:15:00', 2, 0, 'checked_in', 35, 3, 'Extra pillows');
    insertBk.run('BK-2612-1002', 3, 7, dateOffset(0), dateOffset(4), dateOffset(0) + ' 13:40:00', 2, 0, 'checked_in', 65, 4, 'Late checkout');
    insertBk.run('BK-2612-1003', 4, 6, dateOffset(0), dateOffset(3), null, 2, 1, 'confirmed', 65, 3, 'Airport pickup');
    insertBk.run('BK-2612-1004', 2, 1, dateOffset(-5), dateOffset(-2), dateOffset(-5) + ' 14:00:00', 1, 0, 'checked_out', 35, 3, null);

    db.prepare(
      `INSERT INTO booking_services (booking_id, service_id, service_name_en, service_name_km, quantity, unit_price_usd, total_price_usd, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(1, 1, 'Breakfast Buffet', 'អាហារពេលព្រឹកប៊ូហ្វេ', 2, 8, 16, 'Day 1');
    db.prepare(
      `INSERT INTO booking_services (booking_id, service_id, service_name_en, service_name_km, quantity, unit_price_usd, total_price_usd, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(2, 7, 'Airport Pickup', 'ឡានទទួលពីព្រលានយន្តហោះ', 1, 18, 18, 'Flight NH817');
    db.prepare(
      `INSERT INTO booking_services (booking_id, service_id, service_name_en, service_name_km, quantity, unit_price_usd, total_price_usd, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(4, 5, 'Laundry (Per Kg)', 'សេវាបោកអ៊ុត (១ គីឡូ)', 2, 3, 6, null);

    for (const bkId of [1, 2, 3, 4]) recalculateInvoice(bkId);

    // Sample revenue payments across last 14 days so Dashboard chart is rich & alive
    const inv4 = db.prepare('SELECT id, exchange_rate FROM invoices WHERE booking_id = 4').get();
    if (inv4) {
      db.prepare(
        `INSERT INTO payments (invoice_id, amount, currency, exchange_rate, amount_usd_equivalent, payment_method, reference_number, paid_at)
         VALUES (?, ?, 'USD', ?, ?, 'aba_khqr', 'ABA-99887766', ?)`
      ).run(inv4.id, 122.1, inv4.exchange_rate, 122.1, dateOffset(-2) + ' 11:30:00');
      recalculateInvoice(4);
    }
    const inv1 = db.prepare('SELECT id, exchange_rate FROM invoices WHERE booking_id = 1').get();
    if (inv1) {
      db.prepare(
        `INSERT INTO payments (invoice_id, amount, currency, exchange_rate, amount_usd_equivalent, payment_method, reference_number, paid_at)
         VALUES (?, ?, 'USD', ?, ?, 'cash', 'CASH-001', ?)`
      ).run(inv1.id, 60, inv1.exchange_rate, 60, dateOffset(-1) + ' 15:00:00');
      recalculateInvoice(1);
    }
    const inv2 = db.prepare('SELECT id, exchange_rate FROM invoices WHERE booking_id = 2').get();
    if (inv2) {
      db.prepare(
        `INSERT INTO payments (invoice_id, amount, currency, exchange_rate, amount_usd_equivalent, payment_method, reference_number, paid_at)
         VALUES (?, ?, 'USD', ?, ?, 'aba_khqr', 'ABA-11223344', ?)`
      ).run(inv2.id, 150, inv2.exchange_rate, 150, dateOffset(0) + ' 14:10:00');
      recalculateInvoice(2);
    }

    const insertTask = db.prepare(
      `INSERT INTO housekeeping_tasks (room_id, task_type, priority, status, description, scheduled_date)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertTask.run(4, 'cleaning', 'high', 'in_progress', 'Full room cleaning after checkout', dateOffset(0));
    insertTask.run(10, 'maintenance', 'urgent', 'pending', 'Replace AC filter and check cooling', dateOffset(0));
    insertTask.run(6, 'inspection', 'medium', 'pending', 'VIP pre-arrival room inspection', dateOffset(0));
  }
}

// ---------------------------------------------------------------------------
// Helpers (Crypto, JWT, Invoice math)
// ---------------------------------------------------------------------------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(pw, stored) {
  const [salt, key] = String(stored || '').split(':');
  if (!salt || !key) return false;
  const hash = crypto.scryptSync(pw, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return hash.length === keyBuf.length && crypto.timingSafeEqual(hash, keyBuf);
}

function signToken(payload) {
  const h = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 7 * 86400;
  const p = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${sig}`;
}

function verifyToken(token) {
  try {
    const [h, p, sig] = String(token || '').split('.');
    if (!h || !p || !sig) return null;
    const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${h}.${p}`).digest('base64url');
    if (sig !== expected) return null;
    const data = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
    if (data.exp && data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function calcNights(ci, co) {
  const ms = new Date(`${co}T00:00:00Z`) - new Date(`${ci}T00:00:00Z`);
  return Math.max(1, Math.round(ms / 86400000));
}

function genCode(prefix) {
  const d = new Date();
  const ym = String(d.getFullYear()).slice(-2) + String(d.getMonth() + 1).padStart(2, '0');
  return `${prefix}-${ym}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function getSettings() {
  return db.prepare('SELECT * FROM settings WHERE id = 1').get();
}

function recalculateInvoice(bookingId) {
  const bk = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
  if (!bk) return null;
  const svcSum = db.prepare('SELECT COALESCE(SUM(total_price_usd), 0) AS total FROM booking_services WHERE booking_id = ?').get(bookingId).total;
  const settings = getSettings();
  const subtotalRoom = round2(Number(bk.nightly_rate_usd) * Number(bk.total_nights));
  const subtotalServices = round2(Number(svcSum || 0));
  const existing = db.prepare('SELECT * FROM invoices WHERE booking_id = ?').get(bookingId);

  const discount = existing ? round2(existing.discount_usd) : 0;
  const taxRate = existing ? Number(existing.tax_rate) : Number(settings.tax_rate);
  const rate = existing ? Number(existing.exchange_rate) : Number(settings.usd_to_khr_rate);
  const taxable = Math.max(0, subtotalRoom + subtotalServices - discount);
  const taxAmt = round2((taxable * taxRate) / 100);
  const totalUsd = round2(taxable + taxAmt);
  const totalKhr = Math.round(totalUsd * rate);

  if (existing) {
    const paidUsd = round2(
      db.prepare('SELECT COALESCE(SUM(amount_usd_equivalent), 0) AS paid FROM payments WHERE invoice_id = ?').get(existing.id).paid
    );
    let status = existing.status === 'void' ? 'void' : 'unpaid';
    if (status !== 'void') {
      if (paidUsd >= totalUsd - 0.01) status = 'paid';
      else if (paidUsd > 0) status = 'partial';
    }
    db.prepare(
      `UPDATE invoices SET subtotal_room_usd=?, subtotal_services_usd=?, tax_amount_usd=?, total_usd=?, total_khr=?, paid_usd=?, status=? WHERE id=?`
    ).run(subtotalRoom, subtotalServices, taxAmt, totalUsd, totalKhr, paidUsd, status, existing.id);
    return existing.id;
  }

  const info = db.prepare(
    `INSERT INTO invoices (invoice_number, booking_id, guest_id, subtotal_room_usd, subtotal_services_usd, discount_usd, tax_rate, tax_amount_usd, total_usd, exchange_rate, total_khr, paid_usd, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'unpaid')`
  ).run(genCode(settings.invoice_prefix || 'INV'), bk.id, bk.guest_id, subtotalRoom, subtotalServices, discount, taxRate, taxAmt, totalUsd, rate, totalKhr);
  return info.lastInsertRowid;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5_000_000) req.destroy();
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
  });
}

function getAuthUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return null;
  const decoded = verifyToken(token);
  if (!decoded) return null;
  const user = db
    .prepare('SELECT id, full_name, username, email, phone, role, is_active FROM users WHERE id = ?')
    .get(decoded.id);
  if (!user || !user.is_active) return null;
  return user;
}

function todayStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// API Router
// ---------------------------------------------------------------------------
async function handleApi(req, res, url) {
  const method = req.method;
  const pathname = url.pathname;
  const query = Object.fromEntries(url.searchParams.entries());

  if (method === 'OPTIONS') return sendJson(res, 200, {});

  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { status: 'ok', engine: 'node:sqlite' });
  }

  // AUTH
  if (pathname === '/api/auth/setup-status' && method === 'GET') {
    const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
    return sendJson(res, 200, { needsSetup: count === 0 });
  }

  if (pathname === '/api/auth/setup-admin' && method === 'POST') {
    const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
    if (count > 0) return sendJson(res, 403, { message: 'Admin already exists. Please sign in.' });
    const body = await readBody(req);
    if (!body.full_name || !body.username || !body.email || !body.password || body.password.length < 6) {
      return sendJson(res, 400, { message: 'All fields required (password min 6 chars).' });
    }
    try {
      const info = db
        .prepare('INSERT INTO users (full_name, username, email, password_hash, phone, role, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)')
        .run(body.full_name, body.username.toLowerCase(), body.email.toLowerCase(), hashPassword(body.password), body.phone || null, 'admin');
      const user = db.prepare('SELECT id, full_name, username, email, phone, role FROM users WHERE id = ?').get(info.lastInsertRowid);
      return sendJson(res, 201, { token: signToken({ id: user.id, role: user.role }), user });
    } catch (e) {
      return sendJson(res, 409, { message: 'Username or email already exists.' });
    }
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const body = await readBody(req);
    if (!body.full_name || !body.username || !body.email || !body.password || body.password.length < 6) {
      return sendJson(res, 400, { message: 'All fields required (password min 6 chars).' });
    }
    const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
    const role = count === 0 ? 'admin' : 'receptionist';
    try {
      const info = db
        .prepare('INSERT INTO users (full_name, username, email, password_hash, phone, role, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)')
        .run(body.full_name, body.username.toLowerCase(), body.email.toLowerCase(), hashPassword(body.password), body.phone || null, role);
      const user = db.prepare('SELECT id, full_name, username, email, phone, role FROM users WHERE id = ?').get(info.lastInsertRowid);
      return sendJson(res, 201, { token: signToken({ id: user.id, role: user.role }), user });
    } catch (e) {
      return sendJson(res, 409, { message: 'Username or email already exists.' });
    }
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await readBody(req);
    const id = String(body.identifier || '').toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(id, id);
    if (!user || !verifyPassword(body.password || '', user.password_hash)) {
      return sendJson(res, 401, { message: 'Invalid username/email or password' });
    }
    if (!user.is_active) return sendJson(res, 403, { message: 'Account is disabled' });
    db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(user.id);
    const safe = { id: user.id, full_name: user.full_name, username: user.username, email: user.email, phone: user.phone, role: user.role };
    return sendJson(res, 200, { token: signToken({ id: user.id, role: user.role }), user: safe });
  }

  // Protected routes below
  const user = getAuthUser(req);
  if (!user) return sendJson(res, 401, { message: 'Authentication required' });

  if (pathname === '/api/auth/me' && method === 'GET') return sendJson(res, 200, { user });
  if (pathname === '/api/auth/logout' && method === 'POST') return sendJson(res, 200, { message: 'Logged out' });

  if (pathname === '/api/auth/change-password' && method === 'POST') {
    const body = await readBody(req);
    const full = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id);
    if (!verifyPassword(body.current_password || '', full.password_hash)) {
      return sendJson(res, 400, { message: 'Current password is incorrect' });
    }
    if (!body.new_password || body.new_password.length < 6) {
      return sendJson(res, 400, { message: 'New password must be at least 6 characters' });
    }
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(body.new_password), user.id);
    return sendJson(res, 200, { message: 'Password updated successfully' });
  }

  // DASHBOARD
  if (pathname === '/api/dashboard' && method === 'GET') {
    const today = todayStr(0);
    const monthPrefix = today.slice(0, 7);
    const rooms = db.prepare('SELECT status FROM rooms WHERE is_active = 1').all();
    const countStatus = (s) => rooms.filter((r) => r.status === s).length;
    const totalRooms = rooms.length;
    const occupied = countStatus('occupied');

    const checkInsToday = db.prepare(`SELECT COUNT(*) AS c FROM bookings WHERE check_in_date = ? AND status IN ('pending','confirmed','checked_in')`).get(today).c;
    const checkOutsToday = db.prepare(`SELECT COUNT(*) AS c FROM bookings WHERE check_out_date = ? AND status IN ('checked_in','checked_out')`).get(today).c;
    const revToday = db.prepare(`SELECT COALESCE(SUM(amount_usd_equivalent),0) AS s FROM payments WHERE substr(paid_at,1,10) = ?`).get(today).s;
    const revMonth = db.prepare(`SELECT COALESCE(SUM(amount_usd_equivalent),0) AS s FROM payments WHERE substr(paid_at,1,7) = ?`).get(monthPrefix).s;
    const pendingTasks = db.prepare(`SELECT COUNT(*) AS c FROM housekeeping_tasks WHERE status IN ('pending','in_progress')`).get().c;

    const revenueSeries = [];
    for (let i = 13; i >= 0; i--) {
      const iso = todayStr(-i);
      const val = db.prepare(`SELECT COALESCE(SUM(amount_usd_equivalent),0) AS s FROM payments WHERE substr(paid_at,1,10) = ?`).get(iso).s;
      revenueSeries.push({ date: iso, label: iso.slice(5), revenue_usd: round2(val) });
    }

    const recentBookings = db.prepare(`
      SELECT b.*, g.full_name AS guest_name, g.phone AS guest_phone,
             r.room_number, rt.name_en AS room_type_en, rt.name_km AS room_type_km
      FROM bookings b
      JOIN guests g ON g.id = b.guest_id
      JOIN rooms r ON r.id = b.room_id
      JOIN room_types rt ON rt.id = r.room_type_id
      ORDER BY b.id DESC LIMIT 8
    `).all();

    const todayArrivals = db.prepare(`
      SELECT b.id, b.booking_code, b.check_in_date, b.check_out_date, b.status,
             g.full_name AS guest_name, g.phone AS guest_phone, r.room_number
      FROM bookings b
      JOIN guests g ON g.id = b.guest_id
      JOIN rooms r ON r.id = b.room_id
      WHERE (b.check_in_date = ? OR b.check_out_date = ?) AND b.status IN ('pending','confirmed','checked_in')
      ORDER BY b.check_in_date ASC LIMIT 8
    `).all(today, today);

    return sendJson(res, 200, {
      stats: {
        total_rooms: totalRooms,
        available_rooms: countStatus('available'),
        occupied_rooms: occupied,
        reserved_rooms: countStatus('reserved'),
        cleaning_rooms: countStatus('cleaning'),
        maintenance_rooms: countStatus('maintenance'),
        occupancy_rate: totalRooms ? Math.round((occupied / totalRooms) * 100) : 0,
        check_ins_today: checkInsToday,
        check_outs_today: checkOutsToday,
        revenue_today_usd: round2(revToday),
        revenue_month_usd: round2(revMonth),
        pending_tasks: pendingTasks,
      },
      revenueSeries,
      roomStatusDistribution: [
        { key: 'available', value: countStatus('available') },
        { key: 'occupied', value: occupied },
        { key: 'reserved', value: countStatus('reserved') },
        { key: 'cleaning', value: countStatus('cleaning') },
        { key: 'maintenance', value: countStatus('maintenance') },
      ],
      recentBookings,
      todayArrivals,
      settings: getSettings(),
    });
  }

  // ROOM TYPES
  if (pathname === '/api/room-types' && method === 'GET') {
    const rows = db.prepare(`
      SELECT rt.*, (SELECT COUNT(*) FROM rooms r WHERE r.room_type_id = rt.id AND r.is_active = 1) AS room_count
      FROM room_types rt WHERE rt.is_active = 1 ORDER BY rt.base_price_usd ASC
    `).all().map((r) => ({ ...r, amenities: JSON.parse(r.amenities || '[]') }));
    return sendJson(res, 200, { roomTypes: rows });
  }
  if (pathname === '/api/room-types' && method === 'POST') {
    if (!['admin', 'manager'].includes(user.role)) return sendJson(res, 403, { message: 'Forbidden' });
    const b = await readBody(req);
    const amenities = Array.isArray(b.amenities)
      ? b.amenities
      : String(b.amenities || '').split(',').map((s) => s.trim()).filter(Boolean);
    const info = db.prepare(
      `INSERT INTO room_types (name_en, name_km, description_en, description_km, base_price_usd, max_guests, amenities)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(b.name_en, b.name_km, b.description_en || '', b.description_km || '', Number(b.base_price_usd || 0), Number(b.max_guests || 2), JSON.stringify(amenities));
    return sendJson(res, 201, { id: info.lastInsertRowid });
  }
  const rtMatch = pathname.match(/^\/api\/room-types\/(\d+)$/);
  if (rtMatch && method === 'PUT') {
    if (!['admin', 'manager'].includes(user.role)) return sendJson(res, 403, { message: 'Forbidden' });
    const b = await readBody(req);
    const existing = db.prepare('SELECT * FROM room_types WHERE id = ?').get(rtMatch[1]);
    if (!existing) return sendJson(res, 404, { message: 'Not found' });
    const amenities = b.amenities !== undefined
      ? (Array.isArray(b.amenities) ? b.amenities : String(b.amenities).split(',').map((s) => s.trim()).filter(Boolean))
      : JSON.parse(existing.amenities || '[]');
    db.prepare(
      `UPDATE room_types SET name_en=?, name_km=?, description_en=?, description_km=?, base_price_usd=?, max_guests=?, amenities=? WHERE id=?`
    ).run(
      b.name_en ?? existing.name_en, b.name_km ?? existing.name_km,
      b.description_en ?? existing.description_en, b.description_km ?? existing.description_km,
      b.base_price_usd !== undefined ? Number(b.base_price_usd) : existing.base_price_usd,
      b.max_guests !== undefined ? Number(b.max_guests) : existing.max_guests,
      JSON.stringify(amenities), rtMatch[1]
    );
    return sendJson(res, 200, { message: 'Updated' });
  }

  // ROOMS
  if (pathname === '/api/rooms' && method === 'GET') {
    const conds = ['r.is_active = 1'];
    const params = [];
    if (query.status) { conds.push('r.status = ?'); params.push(query.status); }
    const rows = db.prepare(`
      SELECT r.*, rt.name_en AS room_type_en, rt.name_km AS room_type_km,
             rt.base_price_usd, COALESCE(r.price_usd, rt.base_price_usd) AS effective_price_usd,
             rt.max_guests, rt.amenities
      FROM rooms r JOIN room_types rt ON rt.id = r.room_type_id
      WHERE ${conds.join(' AND ')}
      ORDER BY r.floor ASC, r.room_number ASC
    `).all(...params).map((r) => ({ ...r, amenities: JSON.parse(r.amenities || '[]') }));
    return sendJson(res, 200, { rooms: rows });
  }

  if (pathname === '/api/rooms/available' && method === 'GET') {
    const { check_in_date, check_out_date } = query;
    const rows = db.prepare(`
      SELECT r.*, rt.name_en AS room_type_en, rt.name_km AS room_type_km,
             COALESCE(r.price_usd, rt.base_price_usd) AS effective_price_usd, rt.max_guests
      FROM rooms r JOIN room_types rt ON rt.id = r.room_type_id
      WHERE r.is_active = 1 AND r.status != 'maintenance'
        AND r.id NOT IN (
          SELECT room_id FROM bookings
          WHERE status IN ('pending','confirmed','checked_in')
            AND check_in_date < ? AND check_out_date > ?
        )
      ORDER BY r.room_number ASC
    `).all(check_out_date, check_in_date);
    return sendJson(res, 200, { rooms: rows });
  }

  if (pathname === '/api/rooms' && method === 'POST') {
    if (!['admin', 'manager'].includes(user.role)) return sendJson(res, 403, { message: 'Forbidden' });
    const b = await readBody(req);
    try {
      const info = db.prepare(
        `INSERT INTO rooms (room_number, floor, room_type_id, price_usd, status, image_url, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(b.room_number, Number(b.floor || 1), Number(b.room_type_id), b.price_usd !== '' && b.price_usd != null ? Number(b.price_usd) : null, b.status || 'available', b.image_url || null, b.notes || null);
      return sendJson(res, 201, { id: info.lastInsertRowid });
    } catch {
      return sendJson(res, 409, { message: 'Room number already exists' });
    }
  }

  const roomStatusMatch = pathname.match(/^\/api\/rooms\/(\d+)\/status$/);
  if (roomStatusMatch && method === 'PATCH') {
    const b = await readBody(req);
    db.prepare('UPDATE rooms SET status = ? WHERE id = ?').run(b.status, roomStatusMatch[1]);
    return sendJson(res, 200, { message: 'Updated' });
  }

  const roomMatch = pathname.match(/^\/api\/rooms\/(\d+)$/);
  if (roomMatch && method === 'PUT') {
    if (!['admin', 'manager'].includes(user.role)) return sendJson(res, 403, { message: 'Forbidden' });
    const b = await readBody(req);
    const ex = db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomMatch[1]);
    if (!ex) return sendJson(res, 404, { message: 'Not found' });
    db.prepare('UPDATE rooms SET room_number=?, floor=?, room_type_id=?, price_usd=?, status=?, image_url=?, notes=? WHERE id=?').run(
      b.room_number ?? ex.room_number, Number(b.floor ?? ex.floor), Number(b.room_type_id ?? ex.room_type_id),
      b.price_usd === '' ? null : (b.price_usd !== undefined ? Number(b.price_usd) : ex.price_usd),
      b.status ?? ex.status, b.image_url ?? ex.image_url, b.notes ?? ex.notes, roomMatch[1]
    );
    return sendJson(res, 200, { message: 'Updated' });
  }
  if (roomMatch && method === 'DELETE') {
    if (!['admin', 'manager'].includes(user.role)) return sendJson(res, 403, { message: 'Forbidden' });
    db.prepare('UPDATE rooms SET is_active = 0 WHERE id = ?').run(roomMatch[1]);
    return sendJson(res, 200, { message: 'Deleted' });
  }

  // GUESTS
  if (pathname === '/api/guests' && method === 'GET') {
    const rows = db.prepare(`
      SELECT g.*, (SELECT COUNT(*) FROM bookings b WHERE b.guest_id = g.id) AS total_stays
      FROM guests g ORDER BY g.id DESC
    `).all();
    return sendJson(res, 200, { guests: rows });
  }
  if (pathname === '/api/guests' && method === 'POST') {
    const b = await readBody(req);
    const info = db.prepare(
      `INSERT INTO guests (full_name, gender, phone, email, nationality, id_type, id_number, address, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(b.full_name, b.gender || 'male', b.phone, b.email || null, b.nationality || 'Cambodian', b.id_type || 'national_id', b.id_number || null, b.address || null, b.notes || null);
    return sendJson(res, 201, { id: info.lastInsertRowid });
  }
  const guestMatch = pathname.match(/^\/api\/guests\/(\d+)$/);
  if (guestMatch && method === 'GET') {
    const guest = db.prepare('SELECT * FROM guests WHERE id = ?').get(guestMatch[1]);
    if (!guest) return sendJson(res, 404, { message: 'Not found' });
    const stays = db.prepare(`
      SELECT b.*, r.room_number, rt.name_en AS room_type_en, rt.name_km AS room_type_km, i.total_usd, i.status AS invoice_status
      FROM bookings b JOIN rooms r ON r.id = b.room_id JOIN room_types rt ON rt.id = r.room_type_id
      LEFT JOIN invoices i ON i.booking_id = b.id
      WHERE b.guest_id = ? ORDER BY b.check_in_date DESC
    `).all(guestMatch[1]);
    return sendJson(res, 200, { guest, stays });
  }
  if (guestMatch && method === 'PUT') {
    const b = await readBody(req);
    const ex = db.prepare('SELECT * FROM guests WHERE id = ?').get(guestMatch[1]);
    if (!ex) return sendJson(res, 404, { message: 'Not found' });
    db.prepare('UPDATE guests SET full_name=?, gender=?, phone=?, email=?, nationality=?, id_type=?, id_number=?, address=? WHERE id=?').run(
      b.full_name ?? ex.full_name, b.gender ?? ex.gender, b.phone ?? ex.phone, b.email ?? ex.email,
      b.nationality ?? ex.nationality, b.id_type ?? ex.id_type, b.id_number ?? ex.id_number, b.address ?? ex.address, guestMatch[1]
    );
    return sendJson(res, 200, { message: 'Updated' });
  }

  // BOOKINGS
  if (pathname === '/api/bookings' && method === 'GET') {
    const conds = ['1=1'];
    const params = [];
    if (query.status) { conds.push('b.status = ?'); params.push(query.status); }
    const rows = db.prepare(`
      SELECT b.*, g.full_name AS guest_name, g.phone AS guest_phone,
             r.room_number, rt.name_en AS room_type_en, rt.name_km AS room_type_km,
             i.id AS invoice_id, i.invoice_number, i.total_usd AS invoice_total_usd, i.paid_usd AS invoice_paid_usd, i.status AS invoice_status
      FROM bookings b
      JOIN guests g ON g.id = b.guest_id
      JOIN rooms r ON r.id = b.room_id
      JOIN room_types rt ON rt.id = r.room_type_id
      LEFT JOIN invoices i ON i.booking_id = b.id
      WHERE ${conds.join(' AND ')}
      ORDER BY b.check_in_date DESC, b.id DESC
    `).all(...params);
    return sendJson(res, 200, { bookings: rows });
  }

  if (pathname === '/api/bookings' && method === 'POST') {
    const b = await readBody(req);
    if (!b.check_in_date || !b.check_out_date || b.check_out_date <= b.check_in_date) {
      return sendJson(res, 400, { message: 'Check-out must be after check-in' });
    }
    const overlap = db.prepare(`
      SELECT booking_code, check_in_date, check_out_date FROM bookings
      WHERE room_id = ? AND status IN ('pending','confirmed','checked_in')
        AND check_in_date < ? AND check_out_date > ?
    `).get(Number(b.room_id), b.check_out_date, b.check_in_date);
    if (overlap) {
      return sendJson(res, 409, { message: `Room already booked (${overlap.booking_code}: ${overlap.check_in_date} → ${overlap.check_out_date})` });
    }
    const room = db.prepare(`
      SELECT r.id, r.status, COALESCE(r.price_usd, rt.base_price_usd) AS rate
      FROM rooms r JOIN room_types rt ON rt.id = r.room_type_id WHERE r.id = ?
    `).get(Number(b.room_id));
    if (!room) return sendJson(res, 404, { message: 'Room not found' });
    const settings = getSettings();
    const code = genCode(settings.booking_prefix || 'BK');
    const nights = calcNights(b.check_in_date, b.check_out_date);
    const info = db.prepare(`
      INSERT INTO bookings (booking_code, guest_id, room_id, check_in_date, check_out_date, adults, children, status, nightly_rate_usd, total_nights, special_requests, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?, ?, ?)
    `).run(code, Number(b.guest_id), Number(b.room_id), b.check_in_date, b.check_out_date, Number(b.adults || 1), Number(b.children || 0), Number(room.rate), nights, b.special_requests || null, user.id);
    if (b.check_in_date === todayStr(0) && room.status === 'available') {
      db.prepare(`UPDATE rooms SET status = 'reserved' WHERE id = ?`).run(room.id);
    }
    recalculateInvoice(info.lastInsertRowid);
    return sendJson(res, 201, { id: info.lastInsertRowid, booking_code: code });
  }

  // WALK-IN / NEW ROOM RENTAL (Guest + Booking + Optional Check-in & Payment)
  if (pathname === '/api/bookings/walk-in' && method === 'POST') {
    const b = await readBody(req);
    if (!b.check_in_date || !b.check_out_date || b.check_out_date <= b.check_in_date) {
      return sendJson(res, 400, { message: 'Check-out must be after check-in' });
    }
    if (!b.guest_id && (!b.full_name || !b.phone)) {
      return sendJson(res, 400, { message: 'Guest full name and phone number are required' });
    }
    const overlap = db.prepare(`
      SELECT booking_code, check_in_date, check_out_date FROM bookings
      WHERE room_id = ? AND status IN ('pending','confirmed','checked_in')
        AND check_in_date < ? AND check_out_date > ?
    `).get(Number(b.room_id), b.check_out_date, b.check_in_date);
    if (overlap) {
      return sendJson(res, 409, { message: `Room already booked (${overlap.booking_code}: ${overlap.check_in_date} → ${overlap.check_out_date})` });
    }
    const room = db.prepare(`
      SELECT r.id, r.status, COALESCE(r.price_usd, rt.base_price_usd) AS rate
      FROM rooms r JOIN room_types rt ON rt.id = r.room_type_id WHERE r.id = ?
    `).get(Number(b.room_id));
    if (!room) return sendJson(res, 404, { message: 'Room not found' });

    let guestId = b.guest_id ? Number(b.guest_id) : null;
    if (!guestId) {
      const gInfo = db.prepare(
        `INSERT INTO guests (full_name, gender, phone, email, nationality, id_type, id_number, address)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        String(b.full_name).trim(),
        b.gender || 'male',
        String(b.phone).trim(),
        b.email || null,
        b.nationality || 'Cambodian',
        b.id_type || 'national_id',
        b.id_number || null,
        b.address || null
      );
      guestId = gInfo.lastInsertRowid;
    }

    const settings = getSettings();
    const code = genCode(settings.booking_prefix || 'BK');
    const nights = calcNights(b.check_in_date, b.check_out_date);
    const shouldCheckIn = b.check_in_now !== false && b.check_in_now !== 'false';
    const status = shouldCheckIn ? 'checked_in' : 'confirmed';
    const info = db.prepare(`
      INSERT INTO bookings (booking_code, guest_id, room_id, check_in_date, check_out_date, actual_check_in, adults, children, status, nightly_rate_usd, total_nights, special_requests, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      code, guestId, Number(b.room_id), b.check_in_date, b.check_out_date,
      shouldCheckIn ? new Date().toISOString().replace('T', ' ').slice(0, 19) : null,
      Number(b.adults || 1), Number(b.children || 0), status, Number(room.rate), nights,
      b.special_requests || null, user.id
    );

    db.prepare(`UPDATE rooms SET status = ? WHERE id = ?`).run(shouldCheckIn ? 'occupied' : 'reserved', room.id);
    const invoiceId = recalculateInvoice(info.lastInsertRowid);

    const depAmt = Number(b.deposit_amount || 0);
    if (depAmt > 0 && invoiceId) {
      const currency = b.deposit_currency === 'KHR' ? 'KHR' : 'USD';
      const rate = Number(settings.usd_to_khr_rate || 4100);
      const usdEq = currency === 'KHR' ? round2(depAmt / rate) : round2(depAmt);
      db.prepare(
        `INSERT INTO payments (invoice_id, amount, currency, exchange_rate, amount_usd_equivalent, payment_method, reference_number, received_by, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(invoiceId, depAmt, currency, rate, usdEq, b.payment_method || 'cash', b.reference_number || null, user.id, 'Walk-in deposit');
      recalculateInvoice(info.lastInsertRowid);
    }

    return sendJson(res, 201, { id: info.lastInsertRowid, booking_code: code, guest_id: guestId, invoice_id: invoiceId, status });
  }

  const bkAction = pathname.match(/^\/api\/bookings\/(\d+)\/(check-in|check-out|cancel|services)$/);
  if (bkAction && method === 'POST') {
    const [, id, act] = bkAction;
    const bk = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
    if (!bk) return sendJson(res, 404, { message: 'Booking not found' });

    if (act === 'check-in') {
      db.prepare(`UPDATE bookings SET status='checked_in', actual_check_in=datetime('now') WHERE id=?`).run(id);
      db.prepare(`UPDATE rooms SET status='occupied' WHERE id=?`).run(bk.room_id);
      recalculateInvoice(id);
      return sendJson(res, 200, { message: 'Checked in successfully' });
    }
    if (act === 'check-out') {
      db.prepare(`UPDATE bookings SET status='checked_out', actual_check_out=datetime('now') WHERE id=?`).run(id);
      db.prepare(`UPDATE rooms SET status='cleaning' WHERE id=?`).run(bk.room_id);
      db.prepare(`INSERT INTO housekeeping_tasks (room_id, task_type, priority, status, description, scheduled_date) VALUES (?, 'cleaning', 'high', 'pending', ?, ?)`).run(bk.room_id, `Post check-out cleaning (${bk.booking_code})`, todayStr(0));
      recalculateInvoice(id);
      return sendJson(res, 200, { message: 'Checked out successfully' });
    }
    if (act === 'cancel') {
      db.prepare(`UPDATE bookings SET status='cancelled' WHERE id=?`).run(id);
      db.prepare(`UPDATE rooms SET status='available' WHERE id=? AND status IN ('reserved','occupied')`).run(bk.room_id);
      db.prepare(`UPDATE invoices SET status='void' WHERE booking_id=? AND paid_usd=0`).run(id);
      return sendJson(res, 200, { message: 'Booking cancelled' });
    }
    if (act === 'services') {
      const b = await readBody(req);
      const svc = db.prepare('SELECT * FROM services WHERE id = ?').get(Number(b.service_id));
      if (!svc) return sendJson(res, 404, { message: 'Service not found' });
      const qty = Math.max(1, Number(b.quantity || 1));
      const total = round2(svc.price_usd * qty);
      db.prepare(
        `INSERT INTO booking_services (booking_id, service_id, service_name_en, service_name_km, quantity, unit_price_usd, total_price_usd, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, svc.id, svc.name_en, svc.name_km, qty, svc.price_usd, total, b.notes || null);
      recalculateInvoice(id);
      return sendJson(res, 201, { message: 'Service added' });
    }
  }

  // SERVICES
  if (pathname === '/api/services' && method === 'GET') {
    return sendJson(res, 200, { services: db.prepare('SELECT * FROM services WHERE is_active = 1 ORDER BY category, name_en').all() });
  }
  if (pathname === '/api/services' && method === 'POST') {
    const b = await readBody(req);
    const info = db.prepare('INSERT INTO services (name_en, name_km, category, description, price_usd) VALUES (?, ?, ?, ?, ?)').run(
      b.name_en, b.name_km, b.category || 'other', b.description || null, Number(b.price_usd || 0)
    );
    return sendJson(res, 201, { id: info.lastInsertRowid });
  }
  const svcMatch = pathname.match(/^\/api\/services\/(\d+)$/);
  if (svcMatch && method === 'PUT') {
    const b = await readBody(req);
    const ex = db.prepare('SELECT * FROM services WHERE id = ?').get(svcMatch[1]);
    if (!ex) return sendJson(res, 404, { message: 'Not found' });
    db.prepare('UPDATE services SET name_en=?, name_km=?, category=?, description=?, price_usd=? WHERE id=?').run(
      b.name_en ?? ex.name_en, b.name_km ?? ex.name_km, b.category ?? ex.category,
      b.description ?? ex.description, b.price_usd !== undefined ? Number(b.price_usd) : ex.price_usd, svcMatch[1]
    );
    return sendJson(res, 200, { message: 'Updated' });
  }
  if (svcMatch && method === 'DELETE') {
    db.prepare('UPDATE services SET is_active = 0 WHERE id = ?').run(svcMatch[1]);
    return sendJson(res, 200, { message: 'Deleted' });
  }

  // INVOICES
  if (pathname === '/api/invoices' && method === 'GET') {
    const conds = ['1=1'];
    const params = [];
    if (query.status) { conds.push('i.status = ?'); params.push(query.status); }
    const rows = db.prepare(`
      SELECT i.*, b.booking_code, b.check_in_date, b.check_out_date, b.total_nights, b.nightly_rate_usd,
             g.full_name AS guest_name, g.phone AS guest_phone, r.room_number,
             rt.name_en AS room_type_en, rt.name_km AS room_type_km
      FROM invoices i
      JOIN bookings b ON b.id = i.booking_id
      JOIN guests g ON g.id = i.guest_id
      JOIN rooms r ON r.id = b.room_id
      JOIN room_types rt ON rt.id = r.room_type_id
      WHERE ${conds.join(' AND ')}
      ORDER BY i.id DESC
    `).all(...params);
    return sendJson(res, 200, { invoices: rows });
  }

  const invDetailMatch = pathname.match(/^\/api\/invoices\/(\d+)$/);
  if (invDetailMatch && method === 'GET') {
    const invoice = db.prepare(`
      SELECT i.*, b.booking_code, b.check_in_date, b.check_out_date, b.total_nights, b.nightly_rate_usd,
             g.full_name AS guest_name, g.phone AS guest_phone, g.email AS guest_email,
             r.room_number, rt.name_en AS room_type_en, rt.name_km AS room_type_km
      FROM invoices i
      JOIN bookings b ON b.id = i.booking_id
      JOIN guests g ON g.id = i.guest_id
      JOIN rooms r ON r.id = b.room_id
      JOIN room_types rt ON rt.id = r.room_type_id
      WHERE i.id = ?
    `).get(invDetailMatch[1]);
    if (!invoice) return sendJson(res, 404, { message: 'Not found' });
    const services = db.prepare('SELECT * FROM booking_services WHERE booking_id = ?').all(invoice.booking_id);
    const payments = db.prepare('SELECT * FROM payments WHERE invoice_id = ? ORDER BY paid_at ASC').all(invoice.id);
    return sendJson(res, 200, { invoice, services, payments, settings: getSettings() });
  }

  const invPayMatch = pathname.match(/^\/api\/invoices\/(\d+)\/payments$/);
  if (invPayMatch && method === 'POST') {
    const b = await readBody(req);
    const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invPayMatch[1]);
    if (!inv) return sendJson(res, 404, { message: 'Invoice not found' });
    const rate = Number(inv.exchange_rate || 4100);
    const amount = Number(b.amount || 0);
    if (amount <= 0) return sendJson(res, 400, { message: 'Amount must be greater than 0' });
    const currency = b.currency === 'KHR' ? 'KHR' : 'USD';
    const usdEq = currency === 'KHR' ? round2(amount / rate) : round2(amount);
    db.prepare(
      `INSERT INTO payments (invoice_id, amount, currency, exchange_rate, amount_usd_equivalent, payment_method, reference_number, received_by, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(inv.id, amount, currency, rate, usdEq, b.payment_method || 'cash', b.reference_number || null, user.id, b.notes || null);
    recalculateInvoice(inv.booking_id);
    return sendJson(res, 201, { message: 'Payment recorded' });
  }

  // HOUSEKEEPING
  if (pathname === '/api/housekeeping' && method === 'GET') {
    const rows = db.prepare(`
      SELECT t.*, r.room_number, r.floor, r.status AS room_status
      FROM housekeeping_tasks t JOIN rooms r ON r.id = t.room_id
      ORDER BY CASE t.status WHEN 'in_progress' THEN 1 WHEN 'pending' THEN 2 WHEN 'completed' THEN 3 ELSE 4 END,
               CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END
    `).all();
    return sendJson(res, 200, { tasks: rows });
  }
  if (pathname === '/api/housekeeping' && method === 'POST') {
    const b = await readBody(req);
    const info = db.prepare(
      `INSERT INTO housekeeping_tasks (room_id, task_type, priority, status, description, scheduled_date) VALUES (?, ?, ?, 'pending', ?, ?)`
    ).run(Number(b.room_id), b.task_type || 'cleaning', b.priority || 'medium', b.description, b.scheduled_date || todayStr(0));
    if (b.task_type === 'maintenance' || b.task_type === 'repair') {
      db.prepare(`UPDATE rooms SET status='maintenance' WHERE id=?`).run(Number(b.room_id));
    } else {
      db.prepare(`UPDATE rooms SET status='cleaning' WHERE id=? AND status='available'`).run(Number(b.room_id));
    }
    return sendJson(res, 201, { id: info.lastInsertRowid });
  }
  const hkStatusMatch = pathname.match(/^\/api\/housekeeping\/(\d+)\/status$/);
  if (hkStatusMatch && method === 'PATCH') {
    const b = await readBody(req);
    const task = db.prepare('SELECT * FROM housekeeping_tasks WHERE id = ?').get(hkStatusMatch[1]);
    if (!task) return sendJson(res, 404, { message: 'Not found' });
    db.prepare(`UPDATE housekeeping_tasks SET status=?, completed_at=? WHERE id=?`).run(
      b.status, b.status === 'completed' ? new Date().toISOString() : null, task.id
    );
    if (b.status === 'completed') {
      db.prepare(`UPDATE rooms SET status='available' WHERE id=? AND status IN ('cleaning','maintenance')`).run(task.room_id);
    }
    return sendJson(res, 200, { message: 'Updated' });
  }
  const hkMatch = pathname.match(/^\/api\/housekeeping\/(\d+)$/);
  if (hkMatch && method === 'DELETE') {
    db.prepare('DELETE FROM housekeeping_tasks WHERE id = ?').run(hkMatch[1]);
    return sendJson(res, 200, { message: 'Deleted' });
  }

  // USERS (STAFF)
  if (pathname === '/api/users' && method === 'GET') {
    if (!['admin', 'manager', 'receptionist'].includes(user.role)) return sendJson(res, 403, { message: 'Forbidden' });
    const rows = db.prepare('SELECT id, full_name, username, email, phone, role, is_active, last_login_at, created_at FROM users ORDER BY id DESC').all();
    return sendJson(res, 200, { users: rows });
  }
  if (pathname === '/api/users' && method === 'POST') {
    if (user.role !== 'admin') return sendJson(res, 403, { message: 'Only Admin can create staff accounts' });
    const b = await readBody(req);
    try {
      const info = db.prepare('INSERT INTO users (full_name, username, email, password_hash, phone, role, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)').run(
        b.full_name, b.username.toLowerCase(), b.email.toLowerCase(), hashPassword(b.password), b.phone || null, b.role || 'receptionist'
      );
      return sendJson(res, 201, { id: info.lastInsertRowid });
    } catch {
      return sendJson(res, 409, { message: 'Username or email already exists' });
    }
  }
  const uMatch = pathname.match(/^\/api\/users\/(\d+)$/);
  if (uMatch && method === 'PUT') {
    if (user.role !== 'admin') return sendJson(res, 403, { message: 'Forbidden' });
    const b = await readBody(req);
    const ex = db.prepare('SELECT * FROM users WHERE id = ?').get(uMatch[1]);
    if (!ex) return sendJson(res, 404, { message: 'Not found' });
    db.prepare('UPDATE users SET full_name=?, phone=?, role=?, is_active=? WHERE id=?').run(
      b.full_name ?? ex.full_name, b.phone ?? ex.phone, b.role ?? ex.role,
      b.is_active !== undefined ? (b.is_active ? 1 : 0) : ex.is_active, uMatch[1]
    );
    return sendJson(res, 200, { message: 'Updated' });
  }

  // REPORTS
  if (pathname === '/api/reports' && method === 'GET') {
    const start = query.start_date || todayStr(-29);
    const end = query.end_date || todayStr(0);
    const period = query.period === 'monthly' ? 'monthly' : 'daily';
    const labelExpr = period === 'monthly' ? 'substr(paid_at,1,7)' : 'substr(paid_at,1,10)';
    const revenueRows = db.prepare(`
      SELECT ${labelExpr} AS label, COUNT(*) AS payment_count, ROUND(SUM(amount_usd_equivalent),2) AS revenue_usd
      FROM payments WHERE substr(paid_at,1,10) BETWEEN ? AND ?
      GROUP BY label ORDER BY label ASC
    `).all(start, end);
    const bookingSummary = db.prepare(`
      SELECT COUNT(*) AS total_bookings,
             SUM(CASE WHEN status='checked_out' THEN 1 ELSE 0 END) AS completed_stays,
             SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS cancelled_bookings,
             COALESCE(SUM(CASE WHEN status!='cancelled' THEN total_nights ELSE 0 END),0) AS total_nights_sold
      FROM bookings WHERE check_in_date BETWEEN ? AND ?
    `).get(start, end);
    const topRoomTypes = db.prepare(`
      SELECT rt.name_en, rt.name_km, COUNT(b.id) AS bookings_count,
             ROUND(COALESCE(SUM(b.nightly_rate_usd * b.total_nights),0),2) AS room_revenue_usd
      FROM room_types rt
      LEFT JOIN rooms r ON r.room_type_id = rt.id
      LEFT JOIN bookings b ON b.room_id = r.id AND b.status!='cancelled' AND b.check_in_date BETWEEN ? AND ?
      GROUP BY rt.id ORDER BY room_revenue_usd DESC
    `).all(start, end);
    return sendJson(res, 200, { period, start_date: start, end_date: end, revenueRows, bookingSummary, topRoomTypes });
  }

  if (pathname === '/api/reports/export' && method === 'GET') {
    const start = query.start_date || todayStr(-29);
    const end = query.end_date || todayStr(0);
    const rows = db.prepare(`
      SELECT p.paid_at, i.invoice_number, b.booking_code, g.full_name AS guest_name, r.room_number,
             p.amount, p.currency, p.exchange_rate, p.amount_usd_equivalent, p.payment_method, p.reference_number
      FROM payments p
      JOIN invoices i ON i.id = p.invoice_id
      JOIN bookings b ON b.id = i.booking_id
      JOIN guests g ON g.id = i.guest_id
      JOIN rooms r ON r.id = b.room_id
      WHERE substr(p.paid_at,1,10) BETWEEN ? AND ?
      ORDER BY p.paid_at DESC
    `).all(start, end);
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = ['Date,Invoice,Booking,Guest,Room,Amount,Currency,Rate,USD Equivalent,Method,Reference'];
    for (const r of rows) {
      lines.push([r.paid_at, r.invoice_number, r.booking_code, r.guest_name, r.room_number, r.amount, r.currency, r.exchange_rate, r.amount_usd_equivalent, r.payment_method, r.reference_number].map(esc).join(','));
    }
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="hotel-report-${start}-to-${end}.csv"`,
    });
    return res.end('\uFEFF' + lines.join('\n'));
  }

  // SETTINGS
  if (pathname === '/api/settings' && method === 'GET') {
    return sendJson(res, 200, { settings: getSettings() });
  }
  if (pathname === '/api/settings' && method === 'PUT') {
    if (!['admin', 'manager'].includes(user.role)) return sendJson(res, 403, { message: 'Forbidden' });
    const b = await readBody(req);
    const ex = getSettings();
    db.prepare(`
      UPDATE settings SET hotel_name_en=?, hotel_name_km=?, address_en=?, address_km=?,
      phone=?, email=?, tax_rate=?, usd_to_khr_rate=?, receipt_footer_en=?, receipt_footer_km=? WHERE id=1
    `).run(
      b.hotel_name_en ?? ex.hotel_name_en, b.hotel_name_km ?? ex.hotel_name_km,
      b.address_en ?? ex.address_en, b.address_km ?? ex.address_km,
      b.phone ?? ex.phone, b.email ?? ex.email,
      b.tax_rate !== undefined ? Number(b.tax_rate) : ex.tax_rate,
      b.usd_to_khr_rate !== undefined ? Number(b.usd_to_khr_rate) : ex.usd_to_khr_rate,
      b.receipt_footer_en ?? ex.receipt_footer_en, b.receipt_footer_km ?? ex.receipt_footer_km
    );
    return sendJson(res, 200, { settings: getSettings() });
  }

  return sendJson(res, 404, { message: `API route not found: ${method} ${pathname}` });
}

// ---------------------------------------------------------------------------
// Static file server (SPA fallback)
// ---------------------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

function serveStatic(req, res, url) {
  let filePath = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

initDatabase();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) {
      return await handleApi(req, res, url);
    }
    return serveStatic(req, res, url);
  } catch (err) {
    console.error(err);
    return sendJson(res, 500, { message: err.message || 'Internal server error' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🏨 Angkor Grand Hotel Management System is LIVE!`);
  console.log(`   👉 Open in browser: http://localhost:${PORT}`);
  console.log(`   💾 Database: ${DB_PATH} (SQLite persistent)\n`);
});
