const { pool } = require('../config/db');

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function calculateNights(checkInDate, checkOutDate) {
  const start = new Date(`${checkInDate}T00:00:00Z`);
  const end = new Date(`${checkOutDate}T00:00:00Z`);
  const diffMs = end.getTime() - start.getTime();
  return Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
}

function generateCode(prefix = 'BK') {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${y}${m}${d}-${rand}`;
}

async function getSettings(conn = pool) {
  const [rows] = await conn.execute('SELECT * FROM settings WHERE id = 1 LIMIT 1');
  if (rows.length) return rows[0];
  return {
    tax_rate: 10.0,
    usd_to_khr_rate: 4100.0,
    invoice_prefix: 'INV',
    booking_prefix: 'BK',
  };
}

async function recalculateInvoice(conn, bookingId, createdBy = null) {
  const [bookings] = await conn.execute(
    'SELECT id, guest_id, nightly_rate_usd, total_nights FROM bookings WHERE id = ? LIMIT 1',
    [bookingId]
  );
  if (!bookings.length) return null;
  const booking = bookings[0];

  const [serviceSums] = await conn.execute(
    'SELECT COALESCE(SUM(total_price_usd), 0) AS total FROM booking_services WHERE booking_id = ?',
    [bookingId]
  );
  const settings = await getSettings(conn);
  const subtotalRoom = round2(Number(booking.nightly_rate_usd) * Number(booking.total_nights));
  const subtotalServices = round2(Number(serviceSums[0].total || 0));

  const [existing] = await conn.execute(
    'SELECT * FROM invoices WHERE booking_id = ? LIMIT 1',
    [bookingId]
  );

  const discountUsd = existing.length ? round2(Number(existing[0].discount_usd || 0)) : 0;
  const taxRate = existing.length ? Number(existing[0].tax_rate) : Number(settings.tax_rate || 0);
  const exchangeRate = existing.length
    ? Number(existing[0].exchange_rate)
    : Number(settings.usd_to_khr_rate || 4100);

  const taxableBase = Math.max(0, subtotalRoom + subtotalServices - discountUsd);
  const taxAmount = round2((taxableBase * taxRate) / 100);
  const totalUsd = round2(taxableBase + taxAmount);
  const totalKhr = Math.round(totalUsd * exchangeRate);

  if (existing.length) {
    const invoice = existing[0];
    const [paidSums] = await conn.execute(
      'SELECT COALESCE(SUM(amount_usd_equivalent), 0) AS paid FROM payments WHERE invoice_id = ?',
      [invoice.id]
    );
    const paidUsd = round2(Number(paidSums[0].paid || 0));
    let status = invoice.status === 'void' ? 'void' : 'unpaid';
    if (status !== 'void') {
      if (paidUsd >= totalUsd - 0.01 && totalUsd >= 0) status = 'paid';
      else if (paidUsd > 0) status = 'partial';
      else status = 'unpaid';
    }

    await conn.execute(
      `UPDATE invoices
       SET subtotal_room_usd = ?, subtotal_services_usd = ?, tax_amount_usd = ?,
           total_usd = ?, total_khr = ?, paid_usd = ?, status = ?
       WHERE id = ?`,
      [subtotalRoom, subtotalServices, taxAmount, totalUsd, totalKhr, paidUsd, status, invoice.id]
    );
    return invoice.id;
  }

  const invoiceNumber = generateCode(settings.invoice_prefix || 'INV');
  const [result] = await conn.execute(
    `INSERT INTO invoices (
      invoice_number, booking_id, guest_id, subtotal_room_usd, subtotal_services_usd,
      discount_usd, tax_rate, tax_amount_usd, total_usd, exchange_rate, total_khr,
      paid_usd, status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'unpaid', ?)`,
    [
      invoiceNumber,
      bookingId,
      booking.guest_id,
      subtotalRoom,
      subtotalServices,
      discountUsd,
      taxRate,
      taxAmount,
      totalUsd,
      exchangeRate,
      totalKhr,
      createdBy,
    ]
  );
  return result.insertId;
}

async function logActivity(userId, action, entityType, entityId = null, details = null) {
  try {
    await pool.execute(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details)
       VALUES (?, ?, ?, ?, ?)`,
      [userId || null, action, entityType, entityId || null, details ? JSON.stringify(details) : null]
    );
  } catch (err) {
    console.warn('Activity log warning:', err.message);
  }
}

function csvEscape(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

module.exports = {
  round2,
  calculateNights,
  generateCode,
  getSettings,
  recalculateInvoice,
  logActivity,
  csvEscape,
};
