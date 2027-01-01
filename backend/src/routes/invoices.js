const express = require('express');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { recalculateInvoice, round2, logActivity } = require('../utils/helpers');

const router = express.Router();

// List invoices
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const conditions = ['1=1'];
    const params = [];
    if (status) {
      conditions.push('i.status = ?');
      params.push(status);
    }
    if (search) {
      conditions.push('(i.invoice_number LIKE ? OR b.booking_code LIKE ? OR g.full_name LIKE ? OR r.room_number LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    const [rows] = await pool.execute(
      `SELECT
        i.*,
        b.booking_code, b.check_in_date, b.check_out_date, b.total_nights, b.nightly_rate_usd,
        g.full_name AS guest_name, g.phone AS guest_phone, g.email AS guest_email,
        r.room_number,
        rt.name_en AS room_type_en, rt.name_km AS room_type_km
      FROM invoices i
      JOIN bookings b ON b.id = i.booking_id
      JOIN guests g ON g.id = i.guest_id
      JOIN rooms r ON r.id = b.room_id
      JOIN room_types rt ON rt.id = r.room_type_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY i.issued_at DESC`,
      params
    );

    res.json({ invoices: rows });
  } catch (err) {
    next(err);
  }
});

// Get full invoice details (for printing & payments)
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const [invoices] = await pool.execute(
      `SELECT
        i.*,
        b.booking_code, b.check_in_date, b.check_out_date, b.total_nights, b.nightly_rate_usd, b.adults, b.children,
        g.full_name AS guest_name, g.phone AS guest_phone, g.email AS guest_email, g.address AS guest_address, g.id_number,
        r.room_number,
        rt.name_en AS room_type_en, rt.name_km AS room_type_km
      FROM invoices i
      JOIN bookings b ON b.id = i.booking_id
      JOIN guests g ON g.id = i.guest_id
      JOIN rooms r ON r.id = b.room_id
      JOIN room_types rt ON rt.id = r.room_type_id
      WHERE i.id = ?
      LIMIT 1`,
      [req.params.id]
    );
    if (!invoices.length) return res.status(404).json({ message: 'Invoice not found' });

    const invoice = invoices[0];
    const [services] = await pool.execute(
      'SELECT * FROM booking_services WHERE booking_id = ? ORDER BY ordered_at ASC',
      [invoice.booking_id]
    );
    const [payments] = await pool.execute(
      `SELECT p.*, u.full_name AS received_by_name
       FROM payments p
       LEFT JOIN users u ON u.id = p.received_by
       WHERE p.invoice_id = ?
       ORDER BY p.paid_at ASC`,
      [invoice.id]
    );
    const [settingsRows] = await pool.execute('SELECT * FROM settings WHERE id = 1 LIMIT 1');

    res.json({
      invoice,
      services,
      payments,
      settings: settingsRows[0] || {},
    });
  } catch (err) {
    next(err);
  }
});

// Apply discount / update invoice notes
router.patch(
  '/:id',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.execute('SELECT * FROM invoices WHERE id = ? FOR UPDATE', [
        req.params.id,
      ]);
      if (!rows.length) {
        await conn.rollback();
        return res.status(404).json({ message: 'Invoice not found' });
      }
      const inv = rows[0];
      const discount = req.body.discount_usd !== undefined ? Math.max(0, Number(req.body.discount_usd)) : inv.discount_usd;
      const notes = req.body.notes !== undefined ? req.body.notes : inv.notes;

      await conn.execute('UPDATE invoices SET discount_usd = ?, notes = ? WHERE id = ?', [
        discount,
        notes,
        inv.id,
      ]);
      await recalculateInvoice(conn, inv.booking_id, req.user.id);
      await conn.commit();
      res.json({ message: 'Invoice updated' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// Record payment (USD or KHR)
router.post(
  '/:id/payments',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  [
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    body('currency').isIn(['USD', 'KHR']).withMessage('Currency must be USD or KHR'),
    body('payment_method')
      .isIn(['cash', 'aba_khqr', 'credit_card', 'bank_transfer', 'other'])
      .withMessage('Invalid payment method'),
  ],
  validate,
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.execute('SELECT * FROM invoices WHERE id = ? FOR UPDATE', [
        req.params.id,
      ]);
      if (!rows.length) {
        await conn.rollback();
        return res.status(404).json({ message: 'Invoice not found' });
      }
      const invoice = rows[0];
      if (invoice.status === 'void') {
        await conn.rollback();
        return res.status(400).json({ message: 'Cannot pay a void invoice' });
      }

      const { amount, currency, payment_method, reference_number, notes } = req.body;
      const rate = Number(invoice.exchange_rate || 4100);
      const amountUsdEq = currency === 'KHR' ? round2(Number(amount) / rate) : round2(Number(amount));

      const [payResult] = await conn.execute(
        `INSERT INTO payments (
          invoice_id, amount, currency, exchange_rate, amount_usd_equivalent,
          payment_method, reference_number, received_by, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          invoice.id,
          Number(amount),
          currency,
          rate,
          amountUsdEq,
          payment_method,
          reference_number || null,
          req.user.id,
          notes || null,
        ]
      );

      await recalculateInvoice(conn, invoice.booking_id, req.user.id);
      await conn.commit();

      await logActivity(req.user.id, 'RECORD_PAYMENT', 'payment', payResult.insertId, {
        invoice_id: invoice.id,
        amount,
        currency,
        amountUsdEq,
      });

      res.status(201).json({ message: 'Payment recorded successfully', id: payResult.insertId });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
