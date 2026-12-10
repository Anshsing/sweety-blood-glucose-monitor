require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const bcrypt = require('bcrypt');
const { pool, initDb } = require('./db');

function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function seed() {
  await initDb();

  const email = 'demo@sweety.app';
  const passwordHash = await bcrypt.hash('password123', 10);

  let userRes = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  let userId;

  if (userRes.rows.length === 0) {
    const insertUser = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
      ['Demo Patient', email, passwordHash]
    );
    userId = insertUser.rows[0].id;
  } else {
    userId = userRes.rows[0].id;
  }

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 15);

  const sampleReadings = [
    { date: formatDate(today), slot: 'Morning (fasting)', value: 98 },
    { date: formatDate(today), slot: 'After breakfast', value: 132 },
    { date: formatDate(yesterday), slot: 'Morning (fasting)', value: 102 },
    { date: formatDate(yesterday), slot: 'After lunch', value: 145 },
    { date: formatDate(yesterday), slot: 'After dinner', value: 128 },
    { date: formatDate(lastMonth), slot: 'Morning (fasting)', value: 105 },
    { date: formatDate(lastMonth), slot: 'After lunch', value: 152 },
  ];

  for (const r of sampleReadings) {
    await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
      [userId, r.date, r.slot, r.value]
    );
  }

  console.log('Seed complete! Demo login: demo@sweety.app / password123');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
