const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const VALID_SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function validateReadingInput({ reading_date, slot, value }) {
  if (value === undefined || value === null || value === '') {
    return 'Please enter a glucose value.';
  }

  const num = Number(value);
  if (!Number.isInteger(num) || num < 40 || num > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }

  if (!VALID_SLOTS.includes(slot)) {
    return 'Please select a valid time slot.';
  }

  if (!reading_date || !/^\d{4}-\d{2}-\d{2}$/.test(reading_date)) {
    return 'Please enter a valid date.';
  }

  if (reading_date > getTodayStr()) {
    return 'Date cannot be in the future.';
  }

  return null;
}

router.use(authenticate);

// GET /api/readings?date=YYYY-MM-DD
router.get('/', async (req, res) => {
  try {
    const { date } = req.query;
    let result;
    if (date) {
      result = await pool.query(
        `SELECT id, to_char(reading_date, 'YYYY-MM-DD') AS reading_date, slot, value, created_at
         FROM readings
         WHERE user_id = $1 AND reading_date = $2
         ORDER BY array_position($3::text[], slot)`,
        [req.user.id, date, VALID_SLOTS]
      );
    } else {
      result = await pool.query(
        `SELECT id, to_char(reading_date, 'YYYY-MM-DD') AS reading_date, slot, value, created_at
         FROM readings
         WHERE user_id = $1
         ORDER BY reading_date DESC, array_position($2::text[], slot)`,
        [req.user.id, VALID_SLOTS]
      );
    }
    res.json({ readings: result.rows });
  } catch (err) {
    console.error('Get readings error:', err);
    res.status(500).json({ error: 'Failed to fetch readings.' });
  }
});

// POST /api/readings
router.post('/', async (req, res) => {
  try {
    const { reading_date, slot, value } = req.body;
    const validationError = validateReadingInput({ reading_date, slot, value });
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const existingForDay = await pool.query(
      'SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2',
      [req.user.id, reading_date]
    );

    if (existingForDay.rows.some((r) => r.slot === slot)) {
      return res.status(400).json({ error: `You already have an ${slot} reading for this date.` });
    }

    if (existingForDay.rows.length >= 4) {
      return res.status(400).json({ error: 'You can add only 4 readings per day.' });
    }

    const result = await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, to_char(reading_date, 'YYYY-MM-DD') AS reading_date, slot, value, created_at`,
      [req.user.id, reading_date, slot, Number(value)]
    );

    res.status(201).json({ reading: result.rows[0] });
  } catch (err) {
    console.error('Create reading error:', err);
    res.status(500).json({ error: 'Failed to save reading.' });
  }
});

// PUT /api/readings/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { reading_date, slot, value } = req.body;

    const existing = await pool.query(
      'SELECT id FROM readings WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    const validationError = validateReadingInput({ reading_date, slot, value });
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const existingForDay = await pool.query(
      'SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2 AND id <> $3',
      [req.user.id, reading_date, id]
    );

    if (existingForDay.rows.some((r) => r.slot === slot)) {
      return res.status(400).json({ error: `You already have an ${slot} reading for this date.` });
    }

    if (existingForDay.rows.length >= 4) {
      return res.status(400).json({ error: 'You can add only 4 readings per day.' });
    }

    const result = await pool.query(
      `UPDATE readings
       SET reading_date = $1, slot = $2, value = $3
       WHERE id = $4 AND user_id = $5
       RETURNING id, to_char(reading_date, 'YYYY-MM-DD') AS reading_date, slot, value, created_at`,
      [reading_date, slot, Number(value), id, req.user.id]
    );

    res.json({ reading: result.rows[0] });
  } catch (err) {
    console.error('Update reading error:', err);
    res.status(500).json({ error: 'Failed to update reading.' });
  }
});

// DELETE /api/readings/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    res.json({ deleted: true, id: Number(id) });
  } catch (err) {
    console.error('Delete reading error:', err);
    res.status(500).json({ error: 'Failed to delete reading.' });
  }
});

module.exports = router;
module.exports.VALID_SLOTS = VALID_SLOTS;
