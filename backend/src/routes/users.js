const express = require('express');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { logActivity } = require('../utils/helpers');

const router = express.Router();

// List staff (also used for housekeeping assignment dropdown)
router.get('/', authenticate, authorize('admin', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const { role } = req.query;
    const params = [];
    let where = '';
    if (role) {
      where = 'WHERE role = ?';
      params.push(role);
    }
    const [rows] = await pool.execute(
      `SELECT id, full_name, username, email, phone, role, avatar_url, is_active, last_login_at, created_at
       FROM users ${where}
       ORDER BY created_at DESC`,
      params
    );
    res.json({ users: rows });
  } catch (err) {
    next(err);
  }
});

// Create staff account (Admin only)
router.post(
  '/',
  authenticate,
  authorize('admin'),
  [
    body('full_name').trim().notEmpty().withMessage('Full name is required'),
    body('username').trim().isLength({ min: 3, max: 50 }).withMessage('Username must be 3-50 chars'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role')
      .isIn(['admin', 'manager', 'receptionist', 'housekeeping'])
      .withMessage('Invalid role'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { full_name, username, email, password, phone, role } = req.body;
      const hash = await bcrypt.hash(password, 12);
      const [result] = await pool.execute(
        `INSERT INTO users (full_name, username, email, password_hash, phone, role, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [full_name, username.toLowerCase(), email.toLowerCase(), hash, phone || null, role]
      );
      await logActivity(req.user.id, 'CREATE_USER', 'user', result.insertId, { username, role });
      const [created] = await pool.execute(
        `SELECT id, full_name, username, email, phone, role, is_active, created_at FROM users WHERE id = ?`,
        [result.insertId]
      );
      res.status(201).json({ user: created[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Update staff (Admin only)
router.put('/:id', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'User not found' });
    const existing = rows[0];

    await pool.execute(
      `UPDATE users SET full_name = ?, phone = ?, role = ?, is_active = ? WHERE id = ?`,
      [
        req.body.full_name ?? existing.full_name,
        req.body.phone !== undefined ? req.body.phone : existing.phone,
        req.body.role ?? existing.role,
        req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active,
        req.params.id,
      ]
    );

    if (req.body.password && req.body.password.length >= 6) {
      const hash = await bcrypt.hash(req.body.password, 12);
      await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.params.id]);
    }

    const [updated] = await pool.execute(
      `SELECT id, full_name, username, email, phone, role, is_active, created_at FROM users WHERE id = ?`,
      [req.params.id]
    );
    res.json({ user: updated[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
