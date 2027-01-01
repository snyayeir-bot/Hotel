const express = require('express');
const { pool } = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (_req, res, next) => {
  try {
    const [roomStatsRows] = await pool.execute(`
      SELECT
        COUNT(*) AS total_rooms,
        SUM(status = 'available') AS available_rooms,
        SUM(status = 'occupied') AS occupied_rooms,
        SUM(status = 'reserved') AS reserved_rooms,
        SUM(status = 'cleaning') AS cleaning_rooms,
        SUM(status = 'maintenance') AS maintenance_rooms
      FROM rooms
      WHERE is_active = 1
    `);

    const [todayRows] = await pool.execute(`
      SELECT
        SUM(check_in_date = CURDATE() AND status IN ('pending','confirmed','checked_in')) AS check_ins_today,
        SUM(check_out_date = CURDATE() AND status IN ('checked_in','checked_out')) AS check_outs_today,
        SUM(status = 'checked_in') AS active_stays
      FROM bookings
    `);

    const [revenueRows] = await pool.execute(`
      SELECT
        COALESCE(SUM(CASE WHEN DATE(paid_at) = CURDATE() THEN amount_usd_equivalent ELSE 0 END), 0) AS revenue_today_usd,
        COALESCE(SUM(CASE WHEN YEAR(paid_at) = YEAR(CURDATE()) AND MONTH(paid_at) = MONTH(CURDATE()) THEN amount_usd_equivalent ELSE 0 END), 0) AS revenue_month_usd
      FROM payments
    `);

    const [pendingTasksRows] = await pool.execute(`
      SELECT COUNT(*) AS pending_tasks
      FROM housekeeping_tasks
      WHERE status IN ('pending', 'in_progress')
    `);

    const [chartRows] = await pool.execute(`
      SELECT
        DATE(paid_at) AS date,
        ROUND(SUM(amount_usd_equivalent), 2) AS revenue_usd
      FROM payments
      WHERE paid_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
      GROUP BY DATE(paid_at)
      ORDER BY date ASC
    `);

    // Build full 14-day series so chart always looks rich and continuous
    const revenueMap = new Map(chartRows.map((r) => [r.date, Number(r.revenue_usd)]));
    const revenueSeries = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      revenueSeries.push({
        date: iso,
        label: iso.slice(5),
        revenue_usd: revenueMap.get(iso) || 0,
      });
    }

    const [recentBookings] = await pool.execute(`
      SELECT
        b.id, b.booking_code, b.check_in_date, b.check_out_date, b.status,
        b.nightly_rate_usd, b.total_nights,
        g.full_name AS guest_name, g.phone AS guest_phone,
        r.room_number,
        rt.name_en AS room_type_en, rt.name_km AS room_type_km
      FROM bookings b
      JOIN guests g ON g.id = b.guest_id
      JOIN rooms r ON r.id = b.room_id
      JOIN room_types rt ON rt.id = r.room_type_id
      ORDER BY b.created_at DESC
      LIMIT 8
    `);

    const [todayArrivals] = await pool.execute(`
      SELECT
        b.id, b.booking_code, b.check_in_date, b.check_out_date, b.status,
        g.full_name AS guest_name, g.phone AS guest_phone,
        r.room_number
      FROM bookings b
      JOIN guests g ON g.id = b.guest_id
      JOIN rooms r ON r.id = b.room_id
      WHERE (b.check_in_date = CURDATE() OR b.check_out_date = CURDATE())
        AND b.status IN ('pending', 'confirmed', 'checked_in')
      ORDER BY b.check_in_date ASC
      LIMIT 8
    `);

    const [settingsRows] = await pool.execute(
      'SELECT usd_to_khr_rate, tax_rate, hotel_name_en, hotel_name_km FROM settings WHERE id = 1 LIMIT 1'
    );

    const rs = roomStatsRows[0] || {};
    const totalRooms = Number(rs.total_rooms || 0);
    const occupied = Number(rs.occupied_rooms || 0);

    res.json({
      stats: {
        total_rooms: totalRooms,
        available_rooms: Number(rs.available_rooms || 0),
        occupied_rooms: occupied,
        reserved_rooms: Number(rs.reserved_rooms || 0),
        cleaning_rooms: Number(rs.cleaning_rooms || 0),
        maintenance_rooms: Number(rs.maintenance_rooms || 0),
        occupancy_rate: totalRooms ? Math.round((occupied / totalRooms) * 100) : 0,
        check_ins_today: Number(todayRows[0]?.check_ins_today || 0),
        check_outs_today: Number(todayRows[0]?.check_outs_today || 0),
        active_stays: Number(todayRows[0]?.active_stays || 0),
        revenue_today_usd: Number(revenueRows[0]?.revenue_today_usd || 0),
        revenue_month_usd: Number(revenueRows[0]?.revenue_month_usd || 0),
        pending_tasks: Number(pendingTasksRows[0]?.pending_tasks || 0),
      },
      revenueSeries,
      roomStatusDistribution: [
        { key: 'available', value: Number(rs.available_rooms || 0) },
        { key: 'occupied', value: occupied },
        { key: 'reserved', value: Number(rs.reserved_rooms || 0) },
        { key: 'cleaning', value: Number(rs.cleaning_rooms || 0) },
        { key: 'maintenance', value: Number(rs.maintenance_rooms || 0) },
      ],
      recentBookings,
      todayArrivals,
      settings: settingsRows[0] || { usd_to_khr_rate: 4100, tax_rate: 10 },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
