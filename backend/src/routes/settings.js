const express = require('express');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { logActivity } = require('../utils/helpers');

const router = express.Router();

router.get('/', authenticate, async (_req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM settings WHERE id = 1 LIMIT 1');
    res.json({ settings: rows[0] || {} });
  } catch (err) {
    next(err);
  }
});

router.put('/', authenticate, authorize('admin', 'manager'), async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM settings WHERE id = 1 LIMIT 1');
    const existing = rows[0] || {};
    const fields = {
      hotel_name_en: req.body.hotel_name_en ?? existing.hotel_name_en,
      hotel_name_km: req.body.hotel_name_km ?? existing.hotel_name_km,
      address_en: req.body.address_en ?? existing.address_en,
      address_km: req.body.address_km ?? existing.address_km,
      phone: req.body.phone ?? existing.phone,
      email: req.body.email ?? existing.email,
      website: req.body.website ?? existing.website,
      tax_rate: req.body.tax_rate !== undefined ? Number(req.body.tax_rate) : existing.tax_rate,
      usd_to_khr_rate:
        req.body.usd_to_khr_rate !== undefined
          ? Number(req.body.usd_to_khr_rate)
          : existing.usd_to_khr_rate,
      check_in_time: req.body.check_in_time ?? existing.check_in_time,
      check_out_time: req.body.check_out_time ?? existing.check_out_time,
      invoice_prefix: req.body.invoice_prefix ?? existing.invoice_prefix,
      booking_prefix: req.body.booking_prefix ?? existing.booking_prefix,
      receipt_footer_en: req.body.receipt_footer_en ?? existing.receipt_footer_en,
      receipt_footer_km: req.body.receipt_footer_km ?? existing.receipt_footer_km,
    };

    await pool.execute(
      `UPDATE settings SET
        hotel_name_en = ?, hotel_name_km = ?, address_en = ?, address_km = ?,
        phone = ?, email = ?, website = ?, tax_rate = ?, usd_to_khr_rate = ?,
        check_in_time = ?, check_out_time = ?, invoice_prefix = ?, booking_prefix = ?,
        receipt_footer_en = ?, receipt_footer_km = ?
       WHERE id = 1`,
      Object.values(fields)
    );

    await logActivity(req.user.id, 'UPDATE_SETTINGS', 'settings', 1);
    const [updated] = await pool.execute('SELECT * FROM settings WHERE id = 1 LIMIT 1');
    res.json({ settings: updated[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
