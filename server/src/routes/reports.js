const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { VALID_SLOTS } = require('./readings');

const router = express.Router();
router.use(authenticate);

function formatDate(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

async function getSummary(userId, startDate, endDate) {
  const result = await pool.query(
    `SELECT
       COUNT(*)::int AS count,
       MAX(value)::int AS highest,
       MIN(value)::int AS lowest,
       ROUND(AVG(value), 1)::float AS average
     FROM readings
     WHERE user_id = $1 AND reading_date >= $2 AND reading_date <= $3`,
    [userId, startDate, endDate]
  );
  const row = result.rows[0];
  return {
    startDate,
    endDate,
    count: row.count,
    highest: row.count > 0 ? row.highest : null,
    lowest: row.count > 0 ? row.lowest : null,
    average: row.count > 0 ? row.average : null,
  };
}

// GET /api/reports?date=YYYY-MM-DD
router.get('/', async (req, res) => {
  try {
    const dateParam = req.query.date;
    if (!dateParam || !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
    }

    const [yearStr, monthStr] = dateParam.split('-');
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1; // 0-based

    // 1. Daily: selected date
    const dailySummary = await getSummary(req.user.id, dateParam, dateParam);
    const dailyReadingsRes = await pool.query(
      `SELECT id, to_char(reading_date, 'YYYY-MM-DD') AS reading_date, slot, value
       FROM readings
       WHERE user_id = $1 AND reading_date = $2
       ORDER BY array_position($3::text[], slot)`,
      [req.user.id, dateParam, VALID_SLOTS]
    );

    // 2. Month-to-date: 1st of selected month to selected date
    const mtdStart = formatDate(year, monthIndex, 1);
    const monthToDate = await getSummary(req.user.id, mtdStart, dateParam);

    // 3. Monthly: whole previous month
    const prevMonthDate = new Date(year, monthIndex, 0); // last day of previous month
    const prevYear = prevMonthDate.getFullYear();
    const prevMonthIndex = prevMonthDate.getMonth();
    const prevStart = formatDate(prevYear, prevMonthIndex, 1);
    const prevEnd = formatDate(prevYear, prevMonthIndex, prevMonthDate.getDate());
    const monthly = await getSummary(req.user.id, prevStart, prevEnd);

    res.json({
      daily: {
        ...dailySummary,
        readings: dailyReadingsRes.rows,
      },
      monthToDate,
      monthly,
    });
  } catch (err) {
    console.error('Reports error:', err);
    res.status(500).json({ error: 'Failed to generate reports.' });
  }
});

module.exports = router;
