const express = require('express');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { category } = req.query;
    const params = [];
    let where = 'WHERE is_active = 1';
    if (category) {
      where += ' AND category = ?';
      params.push(category);
    }
    const [rows] = await pool.execute(`SELECT * FROM services ${where} ORDER BY category, name_en`, params);
    res.json({ services: rows });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  authorize('admin', 'manager'),
  [
    body('name_en').trim().notEmpty().withMessage('English name is required'),
    body('name_km').trim().notEmpty().withMessage('Khmer name is required'),
    body('price_usd').isFloat({ min: 0 }).withMessage('Valid price is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name_en, name_km, category, description, price_usd } = req.body;
      const [result] = await pool.execute(
        `INSERT INTO services (name_en, name_km, category, description, price_usd)
         VALUES (?, ?, ?, ?, ?)`,
        [name_en, name_km, category || 'other', description || null, Number(price_usd)]
      );
      const [created] = await pool.execute('SELECT * FROM services WHERE id = ?', [result.insertId]);
      res.status(201).json({ service: created[0] });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/:id', authenticate, authorize('admin', 'manager'), async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM services WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Service not found' });
    const existing = rows[0];
    await pool.execute(
      `UPDATE services SET name_en = ?, name_km = ?, category = ?, description = ?, price_usd = ? WHERE id = ?`,
      [
        req.body.name_en ?? existing.name_en,
        req.body.name_km ?? existing.name_km,
        req.body.category ?? existing.category,
        req.body.description !== undefined ? req.body.description : existing.description,
        req.body.price_usd !== undefined ? Number(req.body.price_usd) : existing.price_usd,
        req.params.id,
      ]
    );
    const [updated] = await pool.execute('SELECT * FROM services WHERE id = ?', [req.params.id]);
    res.json({ service: updated[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, authorize('admin', 'manager'), async (req, res, next) => {
  try {
    await pool.execute('UPDATE services SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Service deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
