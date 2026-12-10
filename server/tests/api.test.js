const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../src/db', () => ({
  pool: {
    query: jest.fn(),
  },
  initDb: jest.fn(),
}));

const { pool } = require('../src/db');
const app = require('../src/app');
const { JWT_SECRET } = require('../src/middleware/auth');

const token = jwt.sign({ id: 1, name: 'Test User', email: 'test@example.com' }, JWT_SECRET);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Sweety API', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('POST /api/readings requires authentication', async () => {
    const res = await request(app).post('/api/readings').send({});
    expect(res.status).toBe(401);
  });

  test('POST /api/readings rejects missing glucose value', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-01-10', slot: 'Morning (fasting)', value: '' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Please enter a glucose value.');
  });

  test('POST /api/readings rejects out-of-range glucose value', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-01-10', slot: 'Morning (fasting)', value: 700 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Value must be between 40 and 600 mg/dl.');
  });

  test('POST /api/readings rejects future date', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2099-01-01', slot: 'Morning (fasting)', value: 110 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Date cannot be in the future.');
  });

  test('POST /api/readings rejects duplicate slot on same date', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 10, slot: 'After lunch' }],
    });

    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-01-10', slot: 'After lunch', value: 140 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('You already have an After lunch reading for this date.');
  });

  test('POST /api/readings rejects more than 4 readings per day', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        { id: 1, slot: 'Morning (fasting)' },
        { id: 2, slot: 'After breakfast' },
        { id: 3, slot: 'After lunch' },
        { id: 4, slot: 'After dinner' },
      ],
    });

    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-01-10', slot: 'Morning (fasting)', value: 100 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('You already have an Morning (fasting) reading for this date.');
  });

  test('GET /api/reports returns daily, monthToDate, and monthly summaries', async () => {
    pool.query
      // daily summary
      .mockResolvedValueOnce({ rows: [{ count: 2, highest: 140, lowest: 95, average: 117.5 }] })
      // daily readings
      .mockResolvedValueOnce({
        rows: [
          { id: 1, reading_date: '2026-10-15', slot: 'Morning (fasting)', value: 95 },
          { id: 2, reading_date: '2026-10-15', slot: 'After lunch', value: 140 },
        ],
      })
      // monthToDate summary
      .mockResolvedValueOnce({ rows: [{ count: 5, highest: 160, lowest: 90, average: 122.4 }] })
      // monthly (prev month) summary
      .mockResolvedValueOnce({ rows: [{ count: 0, highest: null, lowest: null, average: null }] });

    const res = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.daily.count).toBe(2);
    expect(res.body.daily.readings).toHaveLength(2);
    expect(res.body.monthToDate.startDate).toBe('2026-10-01');
    expect(res.body.monthToDate.endDate).toBe('2026-10-15');
    expect(res.body.monthly.startDate).toBe('2026-09-01');
    expect(res.body.monthly.endDate).toBe('2026-09-30');
    expect(res.body.monthly.count).toBe(0);
  });
});
