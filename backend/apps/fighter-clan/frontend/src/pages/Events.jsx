import { useEffect, useMemo, useState } from 'react';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api.js';

const emptyForm = {
  title: '',
  type: 'other',
  priority: 'normal',
  startsAt: '',
  endsAt: '',
  baseId: '',
};

export default function Events() {
  const [events, setEvents] = useState([]);
  const [bases, setBases] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [status, setStatus] = useState('Loading events…');
  const [filter, setFilter] = useState('all');

  const load = () => {
    setStatus('Loading events…');
    const query = filter === 'all' ? '' : `?status=${filter}`;
    Promise.all([apiGet(`/api/war/events${query}`), apiGet('/api/war/bases')])
      .then(([eventData, baseData]) => {
        setEvents(Array.isArray(eventData) ? eventData : []);
        setBases(Array.isArray(baseData) ? baseData : []);
        setStatus('Ready');
      })
      .catch((err) => setStatus(err.message || 'Failed to load'));
  };

  useEffect(() => {
    load();
  }, [filter]);

  const baseOptions = useMemo(
    () => [{ _id: '', name: 'No base' }, ...bases],
    [bases]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('Creating event…');
    try {
      await apiPost('/api/war/events', {
        title: form.title,
        type: form.type,
        priority: form.priority,
        startsAt: form.startsAt,
        endsAt: form.endsAt,
        baseId: form.baseId || undefined,
      });
      setForm(emptyForm);
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to create event');
    }
  };

  const updateStatus = async (id, statusValue) => {
    setStatus('Updating status…');
    try {
      await apiPatch(`/api/war/events/${id}/status`, { status: statusValue });
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to update');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this event?')) return;
    setStatus('Deleting event…');
    try {
      await apiDelete(`/api/war/events/${id}`);
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to delete');
    }
  };

  return (
    <div className="page-shell">
      <div className="page-stack">
        <header className="page-header">
          <h1>Events</h1>
          <p className="muted">{status}</p>
        </header>

        <section className="card-shell">
          <h2>Create Event</h2>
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
              Priority
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </label>
            <label>
              Start
              <input
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                required
              />
            </label>
            <label>
              End
              <input
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                required
              />
            </label>
            <label>
              Base
              <select
                value={form.baseId}
                onChange={(e) => setForm({ ...form, baseId: e.target.value })}
              >
                {baseOptions.map((base) => (
                  <option key={base._id || 'none'} value={base._id}>
                    {base.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="button primary">
              Add event
            </button>
          </form>
        </section>

        <section className="card-shell">
          <div className="row-between">
            <h2>Event List</h2>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="compact"
            >
              <option value="all">All</option>
              <option value="scheduled">Scheduled</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="canceled">Canceled</option>
            </select>
          </div>
          {events.length ? (
            <div className="table">
              {events.map((event) => (
                <div className="table-row" key={event._id}>
                  <div>
                    <div className="list-title">{event.title}</div>
                    <div className="muted small">
                      {event.type} · {new Date(event.startsAt).toLocaleString()} →{' '}
                      {new Date(event.endsAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="row">
                    <select
                      className="compact"
                      value={event.status}
                      onChange={(e) => updateStatus(event._id, e.target.value)}
                    >
                      <option value="scheduled">Scheduled</option>
                      <option value="active">Active</option>
                      <option value="completed">Completed</option>
                      <option value="canceled">Canceled</option>
                    </select>
                    <button
                      className="button danger"
                      type="button"
                      onClick={() => handleDelete(event._id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No events yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
