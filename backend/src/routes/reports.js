const express = require('express');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { csvEscape } = require('../utils/helpers');

const router = express.Router();

// Daily or Monthly report summary
router.get('/', authenticate, authorize('admin', 'manager'), async (req, res, next) => {
  try {
    const period = req.query.period === 'monthly' ? 'monthly' : 'daily';
    const startDate = req.query.start_date || new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
    const endDate = req.query.end_date || new Date().toISOString().slice(0, 10);

    const groupExpr =
      period === 'monthly' ? "DATE_FORMAT(p.paid_at, '%Y-%m')" : 'DATE(p.paid_at)';

    const [revenueRows] = await pool.execute(
      `SELECT
        ${groupExpr} AS label,
        COUNT(*) AS payment_count,
        ROUND(SUM(p.amount_usd_equivalent), 2) AS revenue_usd
      FROM payments p
      WHERE DATE(p.paid_at) BETWEEN ? AND ?
      GROUP BY label
      ORDER BY label ASC`,
      [startDate, endDate]
    );

    const [paymentMethods] = await pool.execute(
      `SELECT
        payment_method,
        COUNT(*) AS count,
        ROUND(SUM(amount_usd_equivalent), 2) AS total_usd
      FROM payments
      WHERE DATE(paid_at) BETWEEN ? AND ?
      GROUP BY payment_method`,
      [startDate, endDate]
    );

    const [bookingSummary] = await pool.execute(
      `SELECT
        COUNT(*) AS total_bookings,
        SUM(status = 'checked_out') AS completed_stays,
        SUM(status = 'checked_in') AS active_stays,
        SUM(status = 'cancelled') AS cancelled_bookings,
        COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_nights ELSE 0 END), 0) AS total_nights_sold
      FROM bookings
      WHERE check_in_date BETWEEN ? AND ?`,
      [startDate, endDate]
    );

    const [topRoomTypes] = await pool.execute(
      `SELECT
        rt.name_en, rt.name_km,
        COUNT(b.id) AS bookings_count,
        ROUND(COALESCE(SUM(b.nightly_rate_usd * b.total_nights), 0), 2) AS room_revenue_usd
      FROM room_types rt
      LEFT JOIN rooms r ON r.room_type_id = rt.id
      LEFT JOIN bookings b ON b.room_id = r.id
        AND b.status != 'cancelled'
        AND b.check_in_date BETWEEN ? AND ?
      GROUP BY rt.id
      ORDER BY room_revenue_usd DESC`,
      [startDate, endDate]
    );

    res.json({
      period,
      start_date: startDate,
      end_date: endDate,
      revenueRows,
      paymentMethods,
      bookingSummary: bookingSummary[0] || {},
      topRoomTypes,
    });
  } catch (err) {
    next(err);
  }
});

// Export CSV
router.get('/export', authenticate, authorize('admin', 'manager'), async (req, res, next) => {
  try {
    const startDate = req.query.start_date || new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
    const endDate = req.query.end_date || new Date().toISOString().slice(0, 10);

    const [rows] = await pool.execute(
      `SELECT
        p.paid_at,
        i.invoice_number,
        b.booking_code,
        g.full_name AS guest_name,
        r.room_number,
        p.amount,
        p.currency,
        p.exchange_rate,
        p.amount_usd_equivalent,
        p.payment_method,
        p.reference_number
      FROM payments p
      JOIN invoices i ON i.id = p.invoice_id
      JOIN bookings b ON b.id = i.booking_id
      JOIN guests g ON g.id = i.guest_id
      JOIN rooms r ON r.id = b.room_id
      WHERE DATE(p.paid_at) BETWEEN ? AND ?
      ORDER BY p.paid_at DESC`,
      [startDate, endDate]
    );

    const headers = [
      'Date',
      'Invoice Number',
      'Booking Code',
      'Guest',
      'Room',
      'Amount',
      'Currency',
      'Exchange Rate',
      'USD Equivalent',
      'Method',
      'Reference',
    ];
    const lines = [headers.join(',')];
    for (const row of rows) {
      lines.push(
        [
          row.paid_at,
          row.invoice_number,
          row.booking_code,
          row.guest_name,
          row.room_number,
          row.amount,
          row.currency,
          row.exchange_rate,
          row.amount_usd_equivalent,
          row.payment_method,
          row.reference_number,
        ]
          .map(csvEscape)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="hotel-report-${startDate}-to-${endDate}.csv"`
    );
    res.send('\uFEFF' + lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
