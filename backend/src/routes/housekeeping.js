const express = require('express');
const { body } = require('express-validator');
const { pool } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, priority, task_type } = req.query;
    const conditions = ['1=1'];
    const params = [];
    if (status) {
      conditions.push('t.status = ?');
      params.push(status);
    }
    if (priority) {
      conditions.push('t.priority = ?');
      params.push(priority);
    }
    if (task_type) {
      conditions.push('t.task_type = ?');
      params.push(task_type);
    }

    const [rows] = await pool.execute(
      `SELECT
        t.*,
        r.room_number, r.floor, r.status AS room_status,
        u.full_name AS assigned_to_name
      FROM housekeeping_tasks t
      JOIN rooms r ON r.id = t.room_id
      LEFT JOIN users u ON u.id = t.assigned_to
      WHERE ${conditions.join(' AND ')}
      ORDER BY
        FIELD(t.status, 'in_progress', 'pending', 'completed', 'cancelled'),
        FIELD(t.priority, 'urgent', 'high', 'medium', 'low'),
        t.scheduled_date ASC`,
      params
    );
    res.json({ tasks: rows });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  authorize('admin', 'manager', 'receptionist', 'housekeeping'),
  [
    body('room_id').isInt({ min: 1 }).withMessage('Room is required'),
    body('description').trim().notEmpty().withMessage('Description is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { room_id, assigned_to, task_type, priority, description, scheduled_date } = req.body;
      const [result] = await pool.execute(
        `INSERT INTO housekeeping_tasks (room_id, assigned_to, task_type, priority, status, description, scheduled_date, created_by)
         VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)`,
        [
          Number(room_id),
          assigned_to ? Number(assigned_to) : null,
          task_type || 'cleaning',
          priority || 'medium',
          description,
          scheduled_date || new Date().toISOString().slice(0, 10),
          req.user.id,
        ]
      );

      if (task_type === 'maintenance' || task_type === 'repair') {
        await pool.execute(`UPDATE rooms SET status = 'maintenance' WHERE id = ?`, [Number(room_id)]);
      } else {
        await pool.execute(`UPDATE rooms SET status = 'cleaning' WHERE id = ? AND status = 'available'`, [
          Number(room_id),
        ]);
      }

      const [created] = await pool.execute('SELECT * FROM housekeeping_tasks WHERE id = ?', [
        result.insertId,
      ]);
      res.status(201).json({ task: created[0] });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id/status',
  authenticate,
  [
    body('status')
      .isIn(['pending', 'in_progress', 'completed', 'cancelled'])
      .withMessage('Invalid status'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const [rows] = await pool.execute('SELECT * FROM housekeeping_tasks WHERE id = ? LIMIT 1', [
        req.params.id,
      ]);
      if (!rows.length) return res.status(404).json({ message: 'Task not found' });
      const task = rows[0];

      const completedAt = req.body.status === 'completed' ? new Date() : null;
      await pool.execute(
        `UPDATE housekeeping_tasks SET status = ?, completed_at = ? WHERE id = ?`,
        [req.body.status, completedAt, task.id]
      );

      if (req.body.status === 'completed') {
        await pool.execute(
          `UPDATE rooms SET status = 'available' WHERE id = ? AND status IN ('cleaning', 'maintenance')`,
          [task.room_id]
        );
      }

      res.json({ message: 'Task status updated' });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', authenticate, authorize('admin', 'manager'), async (req, res, next) => {
  try {
    await pool.execute('DELETE FROM housekeeping_tasks WHERE id = ?', [req.params.id]);
    res.json({ message: 'Task deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
