const express = require('express');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  calculateNights,
  generateCode,
  getSettings,
  recalculateInvoice,
  logActivity,
} = require('../utils/helpers');

const router = express.Router();

// List bookings (also supports calendar range)
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, search, start_date, end_date } = req.query;
    const conditions = ['1=1'];
    const params = [];

    if (status) {
      conditions.push('b.status = ?');
      params.push(status);
    }
    if (start_date && end_date) {
      conditions.push('b.check_in_date <= ? AND b.check_out_date >= ?');
      params.push(end_date, start_date);
    }
    if (search) {
      conditions.push('(b.booking_code LIKE ? OR g.full_name LIKE ? OR g.phone LIKE ? OR r.room_number LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    const [rows] = await pool.execute(
      `SELECT
        b.*,
        g.full_name AS guest_name,
        g.phone AS guest_phone,
        g.email AS guest_email,
        r.room_number,
        r.floor,
        rt.name_en AS room_type_en,
        rt.name_km AS room_type_km,
        i.id AS invoice_id,
        i.invoice_number,
        i.total_usd AS invoice_total_usd,
        i.paid_usd AS invoice_paid_usd,
        i.status AS invoice_status
      FROM bookings b
      JOIN guests g ON g.id = b.guest_id
      JOIN rooms r ON r.id = b.room_id
      JOIN room_types rt ON rt.id = r.room_type_id
      LEFT JOIN invoices i ON i.booking_id = b.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY b.check_in_date DESC, b.id DESC`,
      params
    );

    res.json({ bookings: rows });
  } catch (err) {
    next(err);
  }
});

// Create booking with double-booking prevention in transaction
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  [
    body('guest_id').isInt({ min: 1 }).withMessage('Guest is required'),
    body('room_id').isInt({ min: 1 }).withMessage('Room is required'),
    body('check_in_date').isDate().withMessage('Valid check-in date is required'),
    body('check_out_date').isDate().withMessage('Valid check-out date is required'),
  ],
  validate,
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      const {
        guest_id,
        room_id,
        check_in_date,
        check_out_date,
        adults,
        children,
        special_requests,
        status,
      } = req.body;

      if (check_out_date <= check_in_date) {
        return res.status(400).json({ message: 'Check-out date must be after check-in date' });
      }

      await conn.beginTransaction();

      // Check overlapping bookings for the same room
      const [overlaps] = await conn.execute(
        `SELECT id, booking_code, check_in_date, check_out_date
         FROM bookings
         WHERE room_id = ?
           AND status IN ('pending', 'confirmed', 'checked_in')
           AND check_in_date < ?
           AND check_out_date > ?
         FOR UPDATE`,
        [Number(room_id), check_out_date, check_in_date]
      );

      if (overlaps.length > 0) {
        await conn.rollback();
        const clash = overlaps[0];
        return res.status(409).json({
          message: `Room is already booked (${clash.booking_code}: ${clash.check_in_date} to ${clash.check_out_date})`,
        });
      }

      const [roomRows] = await conn.execute(
        `SELECT r.id, r.status, COALESCE(r.price_usd, rt.base_price_usd) AS nightly_rate
         FROM rooms r
         JOIN room_types rt ON rt.id = r.room_type_id
         WHERE r.id = ? AND r.is_active = 1
         LIMIT 1`,
        [Number(room_id)]
      );
      if (!roomRows.length) {
        await conn.rollback();
        return res.status(404).json({ message: 'Room not found' });
      }

      const settings = await getSettings(conn);
      const bookingCode = generateCode(settings.booking_prefix || 'BK');
      const totalNights = calculateNights(check_in_date, check_out_date);
      const nightlyRate =
        req.body.nightly_rate_usd !== undefined && req.body.nightly_rate_usd !== ''
          ? Number(req.body.nightly_rate_usd)
          : Number(roomRows[0].nightly_rate);
      const initialStatus = ['pending', 'confirmed'].includes(status) ? status : 'confirmed';

      const [result] = await conn.execute(
        `INSERT INTO bookings (
          booking_code, guest_id, room_id, check_in_date, check_out_date,
          adults, children, status, nightly_rate_usd, total_nights, special_requests, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          bookingCode,
          Number(guest_id),
          Number(room_id),
          check_in_date,
          check_out_date,
          Number(adults || 1),
          Number(children || 0),
          initialStatus,
          nightlyRate,
          totalNights,
          special_requests || null,
          req.user.id,
        ]
      );

      // Update room status to reserved if check-in is today and room is currently available
      const todayIso = new Date().toISOString().slice(0, 10);
      if (check_in_date === todayIso && roomRows[0].status === 'available') {
        await conn.execute(`UPDATE rooms SET status = 'reserved' WHERE id = ?`, [Number(room_id)]);
      }

      await recalculateInvoice(conn, result.insertId, req.user.id);
      await conn.commit();

      await logActivity(req.user.id, 'CREATE_BOOKING', 'booking', result.insertId, { bookingCode });
      res.status(201).json({ id: result.insertId, booking_code: bookingCode });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// One-step Walk-in / New Room Rental (Guest + Booking + Optional Check-in & Payment)
router.post(
  '/walk-in',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  [
    body('room_id').isInt({ min: 1 }).withMessage('Room is required'),
    body('check_in_date').isDate().withMessage('Valid check-in date is required'),
    body('check_out_date').isDate().withMessage('Valid check-out date is required'),
  ],
  validate,
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      const {
        guest_id,
        full_name,
        gender,
        phone,
        email,
        nationality,
        id_type,
        id_number,
        address,
        room_id,
        check_in_date,
        check_out_date,
        adults,
        children,
        special_requests,
        check_in_now,
        deposit_amount,
        deposit_currency,
        payment_method,
        reference_number,
      } = req.body;

      if (check_out_date <= check_in_date) {
        return res.status(400).json({ message: 'Check-out date must be after check-in date' });
      }

      if (!guest_id && (!full_name || !phone)) {
        return res.status(400).json({ message: 'Guest full name and phone number are required' });
      }

      await conn.beginTransaction();

      // Overlap check
      const [overlaps] = await conn.execute(
        `SELECT id, booking_code, check_in_date, check_out_date
         FROM bookings
         WHERE room_id = ?
           AND status IN ('pending', 'confirmed', 'checked_in')
           AND check_in_date < ?
           AND check_out_date > ?
         FOR UPDATE`,
        [Number(room_id), check_out_date, check_in_date]
      );
      if (overlaps.length > 0) {
        await conn.rollback();
        const clash = overlaps[0];
        return res.status(409).json({
          message: `Room is already booked (${clash.booking_code}: ${clash.check_in_date} to ${clash.check_out_date})`,
        });
      }

      // Create or reuse guest
      let targetGuestId = guest_id ? Number(guest_id) : null;
      if (!targetGuestId) {
        const [gRes] = await conn.execute(
          `INSERT INTO guests (full_name, gender, phone, email, nationality, id_type, id_number, address)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            String(full_name).trim(),
            gender || 'male',
            String(phone).trim(),
            email || null,
            nationality || 'Cambodian',
            id_type || 'national_id',
            id_number || null,
            address || null,
          ]
        );
        targetGuestId = gRes.insertId;
      }

      const [roomRows] = await conn.execute(
        `SELECT r.id, r.status, COALESCE(r.price_usd, rt.base_price_usd) AS nightly_rate
         FROM rooms r
         JOIN room_types rt ON rt.id = r.room_type_id
         WHERE r.id = ? AND r.is_active = 1
         LIMIT 1`,
        [Number(room_id)]
      );
      if (!roomRows.length) {
        await conn.rollback();
        return res.status(404).json({ message: 'Room not found' });
      }

      const settings = await getSettings(conn);
      const bookingCode = generateCode(settings.booking_prefix || 'BK');
      const totalNights = calculateNights(check_in_date, check_out_date);
      const nightlyRate =
        req.body.nightly_rate_usd !== undefined && req.body.nightly_rate_usd !== ''
          ? Number(req.body.nightly_rate_usd)
          : Number(roomRows[0].nightly_rate);
      const shouldCheckIn = check_in_now !== false && check_in_now !== 'false';
      const initialStatus = shouldCheckIn ? 'checked_in' : 'confirmed';

      const [bRes] = await conn.execute(
        `INSERT INTO bookings (
          booking_code, guest_id, room_id, check_in_date, check_out_date,
          actual_check_in, adults, children, status, nightly_rate_usd, total_nights, special_requests, created_by
        ) VALUES (?, ?, ?, ?, ?, ${shouldCheckIn ? 'NOW()' : 'NULL'}, ?, ?, ?, ?, ?, ?, ?)`,
        [
          bookingCode,
          targetGuestId,
          Number(room_id),
          check_in_date,
          check_out_date,
          Number(adults || 1),
          Number(children || 0),
          initialStatus,
          nightlyRate,
          totalNights,
          special_requests || null,
          req.user.id,
        ]
      );

      await conn.execute(
        `UPDATE rooms SET status = ? WHERE id = ?`,
        [shouldCheckIn ? 'occupied' : 'reserved', Number(room_id)]
      );

      const invoiceId = await recalculateInvoice(conn, bRes.insertId, req.user.id);

      const depAmt = Number(deposit_amount || 0);
      if (depAmt > 0 && invoiceId) {
        const currency = deposit_currency === 'KHR' ? 'KHR' : 'USD';
        const rate = Number(settings.usd_to_khr_rate || 4100);
        const usdEq = currency === 'KHR' ? Math.round((depAmt / rate) * 100) / 100 : Math.round(depAmt * 100) / 100;
        await conn.execute(
          `INSERT INTO payments (
            invoice_id, amount, currency, exchange_rate, amount_usd_equivalent,
            payment_method, reference_number, received_by, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            invoiceId,
            depAmt,
            currency,
            rate,
            usdEq,
            payment_method || 'cash',
            reference_number || null,
            req.user.id,
            'Initial deposit / walk-in payment',
          ]
        );
        await recalculateInvoice(conn, bRes.insertId, req.user.id);
      }

      await conn.commit();
      await logActivity(req.user.id, 'WALK_IN_RENTAL', 'booking', bRes.insertId, {
        bookingCode,
        guestId: targetGuestId,
        status: initialStatus,
      });

      res.status(201).json({
        id: bRes.insertId,
        booking_code: bookingCode,
        guest_id: targetGuestId,
        invoice_id: invoiceId,
        status: initialStatus,
      });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// Check-in
router.post(
  '/:id/check-in',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [
        req.params.id,
      ]);
      if (!rows.length) {
        await conn.rollback();
        return res.status(404).json({ message: 'Booking not found' });
      }
      const booking = rows[0];
      if (!['pending', 'confirmed'].includes(booking.status)) {
        await conn.rollback();
        return res.status(400).json({ message: `Cannot check in a ${booking.status} booking` });
      }

      await conn.execute(
        `UPDATE bookings SET status = 'checked_in', actual_check_in = NOW() WHERE id = ?`,
        [booking.id]
      );
      await conn.execute(`UPDATE rooms SET status = 'occupied' WHERE id = ?`, [booking.room_id]);
      await recalculateInvoice(conn, booking.id, req.user.id);
      await conn.commit();

      await logActivity(req.user.id, 'CHECK_IN', 'booking', booking.id);
      res.json({ message: 'Guest checked in successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// Check-out
router.post(
  '/:id/check-out',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [
        req.params.id,
      ]);
      if (!rows.length) {
        await conn.rollback();
        return res.status(404).json({ message: 'Booking not found' });
      }
      const booking = rows[0];
      if (booking.status !== 'checked_in') {
        await conn.rollback();
        return res.status(400).json({ message: 'Only checked-in bookings can be checked out' });
      }

      await conn.execute(
        `UPDATE bookings SET status = 'checked_out', actual_check_out = NOW() WHERE id = ?`,
        [booking.id]
      );
      await conn.execute(`UPDATE rooms SET status = 'cleaning' WHERE id = ?`, [booking.room_id]);

      // Automatically create a housekeeping task after check-out
      await conn.execute(
        `INSERT INTO housekeeping_tasks (room_id, task_type, priority, status, description, scheduled_date, created_by)
         VALUES (?, 'cleaning', 'high', 'pending', ?, CURDATE(), ?)`,
        [booking.room_id, `Post check-out cleaning (${booking.booking_code})`, req.user.id]
      );

      await recalculateInvoice(conn, booking.id, req.user.id);
      await conn.commit();

      await logActivity(req.user.id, 'CHECK_OUT', 'booking', booking.id);
      res.json({ message: 'Guest checked out successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// Cancel booking
router.post(
  '/:id/cancel',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [
        req.params.id,
      ]);
      if (!rows.length) {
        await conn.rollback();
        return res.status(404).json({ message: 'Booking not found' });
      }
      const booking = rows[0];
      if (['checked_out', 'cancelled'].includes(booking.status)) {
        await conn.rollback();
        return res.status(400).json({ message: `Booking is already ${booking.status}` });
      }

      await conn.execute(`UPDATE bookings SET status = 'cancelled' WHERE id = ?`, [booking.id]);
      await conn.execute(
        `UPDATE rooms SET status = 'available' WHERE id = ? AND status IN ('reserved', 'occupied')`,
        [booking.room_id]
      );
      await conn.execute(
        `UPDATE invoices SET status = 'void' WHERE booking_id = ? AND paid_usd = 0`,
        [booking.id]
      );
      await conn.commit();

      await logActivity(req.user.id, 'CANCEL_BOOKING', 'booking', booking.id);
      res.json({ message: 'Booking cancelled' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// Add extra service to a booking
router.post(
  '/:id/services',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  [
    body('service_id').isInt({ min: 1 }).withMessage('Service is required'),
    body('quantity').optional().isInt({ min: 1, max: 100 }),
  ],
  validate,
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [services] = await conn.execute('SELECT * FROM services WHERE id = ? LIMIT 1', [
        Number(req.body.service_id),
      ]);
      if (!services.length) {
        await conn.rollback();
        return res.status(404).json({ message: 'Service not found' });
      }
      const service = services[0];
      const quantity = Number(req.body.quantity || 1);
      const unitPrice = Number(service.price_usd);
      const totalPrice = Math.round(unitPrice * quantity * 100) / 100;

      await conn.execute(
        `INSERT INTO booking_services (
          booking_id, service_id, service_name_en, service_name_km,
          quantity, unit_price_usd, total_price_usd, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Number(req.params.id),
          service.id,
          service.name_en,
          service.name_km,
          quantity,
          unitPrice,
          totalPrice,
          req.body.notes || null,
          req.user.id,
        ]
      );

      await recalculateInvoice(conn, Number(req.params.id), req.user.id);
      await conn.commit();
      res.status(201).json({ message: 'Service added to booking' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
