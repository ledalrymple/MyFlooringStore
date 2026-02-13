import { useEffect, useState } from 'react';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api.js';

const emptyForm = {
  title: '',
  type: 'other',
  durationMinutes: 60,
  freq: 'daily',
  interval: 1,
  hour: 8,
  minute: 0,
  byWeekday: [],
  byMonthday: [],
  timezone: 'America/Detroit',
};

const weekdays = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
];

export default function Recurring() {
  const [recurring, setRecurring] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [status, setStatus] = useState('Loading recurring rules…');

  const load = () => {
    setStatus('Loading recurring rules…');
    apiGet('/api/war/recurring')
      .then((data) => {
        setRecurring(Array.isArray(data) ? data : []);
        setStatus('Ready');
      })
      .catch((err) => setStatus(err.message || 'Failed to load'));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleWeekday = (value) => {
    setForm((prev) => {
      const exists = prev.byWeekday.includes(value);
      return {
        ...prev,
        byWeekday: exists
          ? prev.byWeekday.filter((day) => day !== value)
          : [...prev.byWeekday, value],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('Creating recurring rule…');
    try {
      await apiPost('/api/war/recurring', {
        title: form.title,
        type: form.type,
        durationMinutes: Number(form.durationMinutes),
        freq: form.freq,
        interval: Number(form.interval),
        hour: Number(form.hour),
        minute: Number(form.minute),
        byWeekday: form.byWeekday,
        byMonthday: form.byMonthday,
        timezone: form.timezone,
      });
      setForm(emptyForm);
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to create');
    }
  };

  const handleToggle = async (id, action) => {
    setStatus('Updating rule…');
    try {
      await apiPatch(`/api/war/recurring/${id}/${action}`, {});
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to update');
    }
  };

  const handleGenerate = async (id) => {
    setStatus('Generating events…');
    try {
      await apiPost(`/api/war/recurring/${id}/generate`, {});
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to generate');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this rule?')) return;
    setStatus('Deleting rule…');
    try {
      await apiDelete(`/api/war/recurring/${id}`);
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to delete');
    }
  };

  return (
    <div className="page-shell">
      <div className="page-stack">
        <header className="page-header">
          <h1>Recurring Rules</h1>
          <p className="muted">{status}</p>
        </header>

        <section className="card-shell">
          <h2>Create Rule</h2>
          <form className="form-grid" onSubmit={handleSubmit}>
            <label>
              Title
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </label>
            <label>
              Type
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="build">Build</option>
                <option value="research">Research</option>
                <option value="upgrade">Upgrade</option>
                <option value="attack">Attack</option>
                <option value="defense">Defense</option>
                <option value="resource">Resource</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>
              Duration (minutes)
              <input
                type="number"
                min="1"
                max="10080"
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
              />
            </label>
            <label>
              Frequency
              <select
                value={form.freq}
                onChange={(e) => setForm({ ...form, freq: e.target.value })}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </label>
            <label>
              Interval
              <input
                type="number"
                min="1"
                max="30"
                value={form.interval}
                onChange={(e) => setForm({ ...form, interval: e.target.value })}
              />
            </label>
            <label>
              Hour (0-23)
              <input
                type="number"
                min="0"
                max="23"
                value={form.hour}
                onChange={(e) => setForm({ ...form, hour: e.target.value })}
              />
            </label>
            <label>
              Minute (0-59)
              <input
                type="number"
                min="0"
                max="59"
                value={form.minute}
                onChange={(e) => setForm({ ...form, minute: e.target.value })}
              />
            </label>
            <label>
              Timezone
              <input
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              />
            </label>
            {form.freq === 'weekly' && (
              <div className="chip-group">
                {weekdays.map((day) => (
                  <button
                    key={day.value}
                    type="button"
                    className={`chip${form.byWeekday.includes(day.value) ? ' active' : ''}`}
                    onClick={() => toggleWeekday(day.value)}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            )}
            {form.freq === 'monthly' && (
              <label>
                Month days (comma separated)
                <input
                  value={form.byMonthday.join(',')}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      byMonthday: e.target.value
                        .split(',')
                        .map((value) => parseInt(value.trim(), 10))
                        .filter((value) => Number.isInteger(value) && value > 0 && value <= 31),
                    })
                  }
                />
              </label>
            )}
            <button type="submit" className="button primary">
              Add rule
            </button>
          </form>
        </section>

        <section className="card-shell">
          <h2>Rules</h2>
          {recurring.length ? (
            <div className="table">
              {recurring.map((rule) => (
                <div className="table-row" key={rule._id}>
                  <div>
                    <div className="list-title">{rule.title}</div>
                    <div className="muted small">
                      {rule.type} · {rule.schedule?.freq} · every {rule.schedule?.interval || 1}
                    </div>
                  </div>
                  <div className="row">
                    <button
                      className="button ghost"
                      type="button"
                      onClick={() => handleToggle(rule._id, rule.isPaused ? 'pause' : 'pause')}
                    >
                      {rule.isPaused ? 'Resume' : 'Pause'}
                    </button>
                    <button
                      className="button ghost"
                      type="button"
                      onClick={() => handleToggle(rule._id, 'archive')}
                    >
                      {rule.isArchived ? 'Unarchive' : 'Archive'}
                    </button>
                    <button
                      className="button ghost"
                      type="button"
                      onClick={() => handleGenerate(rule._id)}
                    >
                      Generate
                    </button>
                    <button
                      className="button danger"
                      type="button"
                      onClick={() => handleDelete(rule._id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No recurring rules yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
