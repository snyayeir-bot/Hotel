const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const env = require('../config/env');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const { logActivity } = require('../utils/helpers');

const router = express.Router();

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
  });
}

// Check if initial admin setup is required (only allowed when users table is empty)
router.get('/setup-status', async (_req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT COUNT(*) AS count FROM users');
    res.json({ needsSetup: Number(rows[0].count) === 0 });
  } catch (err) {
    next(err);
  }
});

// Sign up the very first Admin account
router.post(
  '/setup-admin',
  authLimiter,
  [
    body('full_name').trim().notEmpty().withMessage('Full name is required'),
    body('username').trim().isLength({ min: 3, max: 50 }).withMessage('Username must be 3-50 chars'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [countRows] = await conn.execute('SELECT COUNT(*) AS count FROM users FOR UPDATE');
      if (Number(countRows[0].count) > 0) {
        await conn.rollback();
        return res.status(403).json({
          message: 'Admin account already exists. Please sign in instead.',
        });
      }

      const { full_name, username, email, password, phone } = req.body;
      const passwordHash = await bcrypt.hash(password, 12);

      const [result] = await conn.execute(
        `INSERT INTO users (full_name, username, email, password_hash, phone, role, is_active)
         VALUES (?, ?, ?, ?, ?, 'admin', 1)`,
        [full_name, username.toLowerCase(), email.toLowerCase(), passwordHash, phone || null]
      );

      await conn.commit();

      const user = {
        id: result.insertId,
        full_name,
        username: username.toLowerCase(),
        email: email.toLowerCase(),
        phone: phone || null,
        role: 'admin',
        avatar_url: null,
      };
      const token = signToken(user);
      await logActivity(user.id, 'SETUP_ADMIN', 'user', user.id, { username: user.username });

      res.status(201).json({ token, user });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// Public Register (first account becomes admin; subsequent accounts get receptionist role)
router.post(
  '/register',
  authLimiter,
  [
    body('full_name').trim().notEmpty().withMessage('Full name is required'),
    body('username').trim().isLength({ min: 3, max: 50 }).withMessage('Username must be 3-50 chars'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  async (req, res, next) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [countRows] = await conn.execute('SELECT COUNT(*) AS count FROM users FOR UPDATE');
      const role = Number(countRows[0].count) === 0 ? 'admin' : 'receptionist';

      const { full_name, username, email, password, phone } = req.body;
      const cleanUsername = username.toLowerCase();
      const cleanEmail = email.toLowerCase();

      const [existing] = await conn.execute(
        'SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1',
        [cleanUsername, cleanEmail]
      );
      if (existing.length > 0) {
        await conn.rollback();
        return res.status(409).json({
          message: 'Username or email is already registered.',
        });
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const [result] = await conn.execute(
        `INSERT INTO users (full_name, username, email, password_hash, phone, role, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [full_name, cleanUsername, cleanEmail, passwordHash, phone || null, role]
      );

      await conn.commit();

      const user = {
        id: result.insertId,
        full_name,
        username: cleanUsername,
        email: cleanEmail,
        phone: phone || null,
        role,
        avatar_url: null,
      };
      const token = signToken(user);
      await logActivity(user.id, 'REGISTER', 'user', user.id, { username: user.username, role });

      res.status(201).json({ token, user });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// Login
router.post(
  '/login',
  authLimiter,
  [
    body('identifier').trim().notEmpty().withMessage('Username or email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { identifier, password } = req.body;
      const cleanId = identifier.toLowerCase();

      const [rows] = await pool.execute(
        `SELECT id, full_name, username, email, password_hash, phone, role, avatar_url, is_active
         FROM users
         WHERE username = ? OR email = ?
         LIMIT 1`,
        [cleanId, cleanId]
      );

      if (!rows.length) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }
      const user = rows[0];
      if (!user.is_active) {
        return res.status(403).json({ message: 'Account is deactivated' });
      }

      const ok = await bcrypt.compare(password, user.password_hash);
      if (!ok) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      await pool.execute('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

      const safeUser = {
        id: user.id,
        full_name: user.full_name,
        username: user.username,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar_url: user.avatar_url,
      };
      const token = signToken(safeUser);
      await logActivity(user.id, 'LOGIN', 'user', user.id);

      res.json({ token, user: safeUser });
    } catch (err) {
      next(err);
    }
  }
);

// Current user
router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

// Logout (stateless JWT)
router.post('/logout', authenticate, async (req, res) => {
  await logActivity(req.user.id, 'LOGOUT', 'user', req.user.id);
  res.json({ message: 'Logged out successfully' });
});

// Change password
router.post(
  '/change-password',
  authenticate,
  [
    body('current_password').notEmpty().withMessage('Current password is required'),
    body('new_password').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { current_password, new_password } = req.body;
      const [rows] = await pool.execute('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [
        req.user.id,
      ]);
      if (!rows.length) {
        return res.status(404).json({ message: 'User not found' });
      }

      const ok = await bcrypt.compare(current_password, rows[0].password_hash);
      if (!ok) {
        return res.status(400).json({ message: 'Current password is incorrect' });
      }

      const newHash = await bcrypt.hash(new_password, 12);
      await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
      await logActivity(req.user.id, 'CHANGE_PASSWORD', 'user', req.user.id);

      res.json({ message: 'Password updated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
