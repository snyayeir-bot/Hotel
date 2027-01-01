const express = require('express');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { logActivity } = require('../utils/helpers');

const router = express.Router();

// List guests
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { search } = req.query;
    const params = [];
    let where = '';
    if (search) {
      where = 'WHERE g.full_name LIKE ? OR g.phone LIKE ? OR g.email LIKE ? OR g.id_number LIKE ?';
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    const [rows] = await pool.execute(
      `SELECT
        g.*,
        (SELECT COUNT(*) FROM bookings b WHERE b.guest_id = g.id) AS total_stays,
        (SELECT MAX(b.check_out_date) FROM bookings b WHERE b.guest_id = g.id AND b.status = 'checked_out') AS last_stay
      FROM guests g
      ${where}
      ORDER BY g.created_at DESC`,
      params
    );

    res.json({ guests: rows });
  } catch (err) {
    next(err);
  }
});

// Guest detail + stay history
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const [guests] = await pool.execute('SELECT * FROM guests WHERE id = ? LIMIT 1', [req.params.id]);
    if (!guests.length) return res.status(404).json({ message: 'Guest not found' });

    const [stays] = await pool.execute(
      `SELECT
        b.*,
        r.room_number,
        rt.name_en AS room_type_en,
        rt.name_km AS room_type_km,
        i.invoice_number,
        i.total_usd,
        i.status AS invoice_status
      FROM bookings b
      JOIN rooms r ON r.id = b.room_id
      JOIN room_types rt ON rt.id = r.room_type_id
      LEFT JOIN invoices i ON i.booking_id = b.id
      WHERE b.guest_id = ?
      ORDER BY b.check_in_date DESC`,
      [req.params.id]
    );

    res.json({ guest: guests[0], stays });
  } catch (err) {
    next(err);
  }
});

// Create guest
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  [
    body('full_name').trim().notEmpty().withMessage('Full name is required'),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { full_name, gender, phone, email, nationality, id_type, id_number, address, notes } = req.body;
      const [result] = await pool.execute(
        `INSERT INTO guests (full_name, gender, phone, email, nationality, id_type, id_number, address, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          full_name,
          gender || null,
          phone,
          email || null,
          nationality || 'Cambodian',
          id_type || 'national_id',
          id_number || null,
          address || null,
          notes || null,
        ]
      );

      await logActivity(req.user.id, 'CREATE_GUEST', 'guest', result.insertId, { full_name });
      const [created] = await pool.execute('SELECT * FROM guests WHERE id = ?', [result.insertId]);
      res.status(201).json({ guest: created[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Update guest
router.put(
  '/:id',
  authenticate,
  authorize('admin', 'manager', 'receptionist'),
  async (req, res, next) => {
    try {
      const [rows] = await pool.execute('SELECT * FROM guests WHERE id = ? LIMIT 1', [req.params.id]);
      if (!rows.length) return res.status(404).json({ message: 'Guest not found' });
      const existing = rows[0];

      await pool.execute(
        `UPDATE guests
         SET full_name = ?, gender = ?, phone = ?, email = ?, nationality = ?,
             id_type = ?, id_number = ?, address = ?, notes = ?
         WHERE id = ?`,
        [
          req.body.full_name ?? existing.full_name,
          req.body.gender !== undefined ? req.body.gender : existing.gender,
          req.body.phone ?? existing.phone,
          req.body.email !== undefined ? req.body.email : existing.email,
          req.body.nationality ?? existing.nationality,
          req.body.id_type ?? existing.id_type,
          req.body.id_number !== undefined ? req.body.id_number : existing.id_number,
          req.body.address !== undefined ? req.body.address : existing.address,
          req.body.notes !== undefined ? req.body.notes : existing.notes,
          req.params.id,
        ]
      );

      const [updated] = await pool.execute('SELECT * FROM guests WHERE id = ?', [req.params.id]);
      res.json({ guest: updated[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Delete guest
router.delete('/:id', authenticate, authorize('admin', 'manager'), async (req, res, next) => {
  try {
    const [result] = await pool.execute('DELETE FROM guests WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Guest not found' });
    res.json({ message: 'Guest deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
