const express = require('express');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const { uploadBuffer, deleteImage, isConfigured } = require('../config/cloudinary');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const validate = require('../middleware/validate');
const { logActivity } = require('../utils/helpers');

const router = express.Router();

// List rooms with optional filters
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, room_type_id, floor, search } = req.query;
    const conditions = ['r.is_active = 1'];
    const params = [];

    if (status) {
      conditions.push('r.status = ?');
      params.push(status);
    }
    if (room_type_id) {
      conditions.push('r.room_type_id = ?');
      params.push(Number(room_type_id));
    }
    if (floor) {
      conditions.push('r.floor = ?');
      params.push(Number(floor));
    }
    if (search) {
      conditions.push('(r.room_number LIKE ? OR rt.name_en LIKE ? OR rt.name_km LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [rows] = await pool.execute(
      `SELECT
        r.*,
        rt.name_en AS room_type_en,
        rt.name_km AS room_type_km,
        rt.base_price_usd,
        COALESCE(r.price_usd, rt.base_price_usd) AS effective_price_usd,
        rt.max_guests,
        rt.amenities,
        COALESCE(r.image_url, rt.image_url) AS display_image_url
      FROM rooms r
      JOIN room_types rt ON rt.id = r.room_type_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY r.floor ASC, r.room_number ASC`,
      params
    );

    res.json({ rooms: rows });
  } catch (err) {
    next(err);
  }
});

// Check available rooms for a date range
router.get('/available', authenticate, async (req, res, next) => {
  try {
    const { check_in_date, check_out_date, exclude_booking_id } = req.query;
    if (!check_in_date || !check_out_date) {
      return res.status(400).json({ message: 'check_in_date and check_out_date are required' });
    }

    const params = [check_out_date, check_in_date];
    let excludeClause = '';
    if (exclude_booking_id) {
      excludeClause = 'AND b.id != ?';
      params.push(Number(exclude_booking_id));
    }

    const [rows] = await pool.execute(
      `SELECT
        r.*,
        rt.name_en AS room_type_en,
        rt.name_km AS room_type_km,
        COALESCE(r.price_usd, rt.base_price_usd) AS effective_price_usd,
        rt.max_guests
      FROM rooms r
      JOIN room_types rt ON rt.id = r.room_type_id
      WHERE r.is_active = 1
        AND r.status != 'maintenance'
        AND r.id NOT IN (
          SELECT b.room_id FROM bookings b
          WHERE b.status IN ('pending', 'confirmed', 'checked_in')
            AND b.check_in_date < ?
            AND b.check_out_date > ?
            ${excludeClause}
        )
      ORDER BY r.room_number ASC`,
      params
    );

    res.json({ rooms: rows });
  } catch (err) {
    next(err);
  }
});

// Create room
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager'),
  upload.single('image'),
  [
    body('room_number').trim().notEmpty().withMessage('Room number is required'),
    body('floor').isInt({ min: 0, max: 200 }).withMessage('Valid floor is required'),
    body('room_type_id').isInt({ min: 1 }).withMessage('Room type is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { room_number, floor, room_type_id, price_usd, status, notes } = req.body;
      let imageUrl = req.body.image_url || null;
      let imagePublicId = null;

      if (req.file && isConfigured) {
        const uploaded = await uploadBuffer(req.file.buffer, 'rooms');
        imageUrl = uploaded.url;
        imagePublicId = uploaded.publicId;
      }

      const [result] = await pool.execute(
        `INSERT INTO rooms (room_number, floor, room_type_id, price_usd, status, image_url, image_public_id, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          room_number,
          Number(floor),
          Number(room_type_id),
          price_usd !== '' && price_usd !== undefined && price_usd !== null ? Number(price_usd) : null,
          status || 'available',
          imageUrl,
          imagePublicId,
          notes || null,
        ]
      );

      await logActivity(req.user.id, 'CREATE_ROOM', 'room', result.insertId, { room_number });
      const [created] = await pool.execute('SELECT * FROM rooms WHERE id = ?', [result.insertId]);
      res.status(201).json({ room: created[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Update room
router.put(
  '/:id',
  authenticate,
  authorize('admin', 'manager'),
  upload.single('image'),
  async (req, res, next) => {
    try {
      const [rows] = await pool.execute('SELECT * FROM rooms WHERE id = ? LIMIT 1', [req.params.id]);
      if (!rows.length) return res.status(404).json({ message: 'Room not found' });
      const existing = rows[0];

      let imageUrl = req.body.image_url !== undefined ? req.body.image_url : existing.image_url;
      let imagePublicId = existing.image_public_id;

      if (req.file && isConfigured) {
        const uploaded = await uploadBuffer(req.file.buffer, 'rooms');
        if (existing.image_public_id) await deleteImage(existing.image_public_id);
        imageUrl = uploaded.url;
        imagePublicId = uploaded.publicId;
      }

      const nextPrice =
        req.body.price_usd === ''
          ? null
          : req.body.price_usd !== undefined
          ? Number(req.body.price_usd)
          : existing.price_usd;

      await pool.execute(
        `UPDATE rooms
         SET room_number = ?, floor = ?, room_type_id = ?, price_usd = ?,
             status = ?, image_url = ?, image_public_id = ?, notes = ?
         WHERE id = ?`,
        [
          req.body.room_number ?? existing.room_number,
          req.body.floor !== undefined ? Number(req.body.floor) : existing.floor,
          req.body.room_type_id !== undefined ? Number(req.body.room_type_id) : existing.room_type_id,
          nextPrice,
          req.body.status ?? existing.status,
          imageUrl,
          imagePublicId,
          req.body.notes !== undefined ? req.body.notes : existing.notes,
          req.params.id,
        ]
      );

      await logActivity(req.user.id, 'UPDATE_ROOM', 'room', Number(req.params.id));
      const [updated] = await pool.execute('SELECT * FROM rooms WHERE id = ?', [req.params.id]);
      res.json({ room: updated[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Update status (also usable by receptionist & housekeeping)
router.patch(
  '/:id/status',
  authenticate,
  [
    body('status')
      .isIn(['available', 'occupied', 'reserved', 'cleaning', 'maintenance'])
      .withMessage('Invalid room status'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const [result] = await pool.execute('UPDATE rooms SET status = ? WHERE id = ?', [
        req.body.status,
        req.params.id,
      ]);
      if (!result.affectedRows) return res.status(404).json({ message: 'Room not found' });
      await logActivity(req.user.id, 'UPDATE_ROOM_STATUS', 'room', Number(req.params.id), {
        status: req.body.status,
      });
      res.json({ message: 'Room status updated', status: req.body.status });
    } catch (err) {
      next(err);
    }
  }
);

// Delete room (soft delete)
router.delete('/:id', authenticate, authorize('admin', 'manager'), async (req, res, next) => {
  try {
    const [activeBookings] = await pool.execute(
      `SELECT COUNT(*) AS count FROM bookings
       WHERE room_id = ? AND status IN ('pending', 'confirmed', 'checked_in')`,
      [req.params.id]
    );
    if (Number(activeBookings[0].count) > 0) {
      return res.status(409).json({ message: 'Cannot delete room with active bookings' });
    }
    await pool.execute('UPDATE rooms SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Room deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
