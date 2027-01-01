const express = require('express');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const { uploadBuffer, deleteImage, isConfigured } = require('../config/cloudinary');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const validate = require('../middleware/validate');
const { logActivity } = require('../utils/helpers');

const router = express.Router();

// List room types
router.get('/', authenticate, async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(`
      SELECT rt.*,
        (SELECT COUNT(*) FROM rooms r WHERE r.room_type_id = rt.id AND r.is_active = 1) AS room_count
      FROM room_types rt
      WHERE rt.is_active = 1
      ORDER BY rt.base_price_usd ASC
    `);
    res.json({ roomTypes: rows });
  } catch (err) {
    next(err);
  }
});

// Create room type
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager'),
  upload.single('image'),
  [
    body('name_en').trim().notEmpty().withMessage('English name is required'),
    body('name_km').trim().notEmpty().withMessage('Khmer name is required'),
    body('base_price_usd').isFloat({ min: 0 }).withMessage('Valid base price is required'),
    body('max_guests').optional().isInt({ min: 1, max: 20 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name_en, name_km, description_en, description_km, base_price_usd, max_guests, amenities } = req.body;
      let imageUrl = req.body.image_url || null;
      let imagePublicId = null;

      if (req.file && isConfigured) {
        const uploaded = await uploadBuffer(req.file.buffer, 'room-types');
        imageUrl = uploaded.url;
        imagePublicId = uploaded.publicId;
      }

      const parsedAmenities = Array.isArray(amenities)
        ? amenities
        : typeof amenities === 'string' && amenities.trim()
        ? amenities.startsWith('[')
          ? JSON.parse(amenities)
          : amenities.split(',').map((a) => a.trim()).filter(Boolean)
        : [];

      const [result] = await pool.execute(
        `INSERT INTO room_types (
          name_en, name_km, description_en, description_km,
          base_price_usd, max_guests, amenities, image_url, image_public_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          name_en,
          name_km,
          description_en || null,
          description_km || null,
          Number(base_price_usd),
          Number(max_guests || 2),
          JSON.stringify(parsedAmenities),
          imageUrl,
          imagePublicId,
        ]
      );

      await logActivity(req.user.id, 'CREATE_ROOM_TYPE', 'room_type', result.insertId, { name_en });
      const [created] = await pool.execute('SELECT * FROM room_types WHERE id = ?', [result.insertId]);
      res.status(201).json({ roomType: created[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Update room type
router.put(
  '/:id',
  authenticate,
  authorize('admin', 'manager'),
  upload.single('image'),
  async (req, res, next) => {
    try {
      const [existingRows] = await pool.execute('SELECT * FROM room_types WHERE id = ? LIMIT 1', [
        req.params.id,
      ]);
      if (!existingRows.length) return res.status(404).json({ message: 'Room type not found' });
      const existing = existingRows[0];

      let imageUrl = req.body.image_url !== undefined ? req.body.image_url : existing.image_url;
      let imagePublicId = existing.image_public_id;

      if (req.file && isConfigured) {
        const uploaded = await uploadBuffer(req.file.buffer, 'room-types');
        if (existing.image_public_id) await deleteImage(existing.image_public_id);
        imageUrl = uploaded.url;
        imagePublicId = uploaded.publicId;
      }

      const amenitiesRaw = req.body.amenities;
      let amenitiesJson = existing.amenities;
      if (amenitiesRaw !== undefined) {
        const parsed = Array.isArray(amenitiesRaw)
          ? amenitiesRaw
          : typeof amenitiesRaw === 'string' && amenitiesRaw.trim()
          ? amenitiesRaw.startsWith('[')
            ? JSON.parse(amenitiesRaw)
            : amenitiesRaw.split(',').map((a) => a.trim()).filter(Boolean)
          : [];
        amenitiesJson = JSON.stringify(parsed);
      } else if (typeof amenitiesJson !== 'string') {
        amenitiesJson = JSON.stringify(amenitiesJson || []);
      }

      await pool.execute(
        `UPDATE room_types
         SET name_en = ?, name_km = ?, description_en = ?, description_km = ?,
             base_price_usd = ?, max_guests = ?, amenities = ?, image_url = ?, image_public_id = ?
         WHERE id = ?`,
        [
          req.body.name_en ?? existing.name_en,
          req.body.name_km ?? existing.name_km,
          req.body.description_en ?? existing.description_en,
          req.body.description_km ?? existing.description_km,
          req.body.base_price_usd !== undefined ? Number(req.body.base_price_usd) : existing.base_price_usd,
          req.body.max_guests !== undefined ? Number(req.body.max_guests) : existing.max_guests,
          amenitiesJson,
          imageUrl,
          imagePublicId,
          req.params.id,
        ]
      );

      const [updated] = await pool.execute('SELECT * FROM room_types WHERE id = ?', [req.params.id]);
      res.json({ roomType: updated[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Delete (soft delete) room type
router.delete('/:id', authenticate, authorize('admin', 'manager'), async (req, res, next) => {
  try {
    const [inUse] = await pool.execute(
      'SELECT COUNT(*) AS count FROM rooms WHERE room_type_id = ? AND is_active = 1',
      [req.params.id]
    );
    if (Number(inUse[0].count) > 0) {
      return res.status(409).json({ message: 'Cannot delete room type with active rooms' });
    }
    await pool.execute('UPDATE room_types SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Room type deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
