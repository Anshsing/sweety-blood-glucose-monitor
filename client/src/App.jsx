import { useEffect, useState } from 'react';
import { api } from './api';
import AuthForm from './components/AuthForm';
import Reports from './components/Reports';

const SLOTS = [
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

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('sweety_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [selectedDate, setSelectedDate] = useState(getTodayStr);
  const [readings, setReadings] = useState([]);
  const [reports, setReports] = useState(null);

  const [slot, setSlot] = useState(SLOTS[0]);
  const [value, setValue] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  async function loadData(date) {
    try {
      const [readingsData, reportsData] = await Promise.all([
        api.getReadings(date),
        api.getReports(date),
      ]);
      setReadings(readingsData.readings);
      setReports(reportsData);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (user) {
      loadData(selectedDate);
    }
  }, [user, selectedDate]);

  function handleLogout() {
    localStorage.removeItem('sweety_token');
    localStorage.removeItem('sweety_user');
    setUser(null);
    setReadings([]);
    setReports(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (value === '') {
      setError('Please enter a glucose value.');
      return;
    }

    try {
      const payload = {
        reading_date: selectedDate,
        slot,
        value: Number(value),
      };

      if (editingId) {
        await api.updateReading(editingId, payload);
        setEditingId(null);
      } else {
        await api.createReading(payload);
      }

      setValue('');
      await loadData(selectedDate);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleEdit(reading) {
    setEditingId(reading.id);
    setSlot(reading.slot);
    setValue(String(reading.value));
    setError('');
  }

  async function handleDelete(id) {
    setError('');
    try {
      await api.deleteReading(id);
      if (editingId === id) {
        setEditingId(null);
        setValue('');
      }
      await loadData(selectedDate);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!user) {
    return (
      <div className="container">
        <AuthForm onAuth={setUser} />
      </div>
    );
  }

  return (
    <div className="container">
      <header>
        <div>
          <h1>Sweety</h1>
          <span className="muted">Signed in as {user.name}</span>
        </div>
        <button className="secondary" onClick={handleLogout}>
          Log Out
        </button>
      </header>

      <div className="card">
        <div className="field" style={{ maxWidth: 220 }}>
          <label htmlFor="selectedDate">Selected Date</label>
          <input
            id="selectedDate"
            type="date"
            max={getTodayStr()}
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setEditingId(null);
              setValue('');
              setError('');
            }}
          />
        </div>
      </div>

      <div className="card">
        <h2>{editingId ? 'Edit Reading' : 'Add Reading'}</h2>
        <form onSubmit={handleSubmit} className="form-row">
          <div className="field">
            <label htmlFor="slot">Time Slot</label>
            <select id="slot" value={slot} onChange={(e) => setSlot(e.target.value)}>
              {SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="value">Glucose (mg/dl)</label>
            <input
              id="value"
              type="number"
              placeholder="e.g. 110"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>
          <button type="submit">{editingId ? 'Update' : 'Add'}</button>
          {editingId && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setEditingId(null);
                setValue('');
                setError('');
              }}
            >
              Cancel
            </button>
          )}
        </form>
        {error && <div className="error">{error}</div>}
      </div>

      <div className="card">
        <h2>Readings for {selectedDate}</h2>
        {readings.length === 0 ? (
          <p className="muted">No readings for this date yet.</p>
        ) : (
          <ul className="readings-list">
            {readings.map((r) => (
              <li key={r.id} className="reading-item">
                <div>
                  <strong>{r.slot}</strong>: {r.value} mg/dl
                </div>
                <div className="reading-actions">
                  <button className="secondary" onClick={() => handleEdit(r)}>
                    Edit
                  </button>
                  <button className="danger" onClick={() => handleDelete(r.id)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Reports reports={reports} />
    </div>
  );
}
