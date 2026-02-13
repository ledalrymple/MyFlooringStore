import { useEffect, useState } from 'react';
import { apiGet } from '../lib/api.js';

export default function Overview() {
  const [me, setMe] = useState(null);
  const [summary, setSummary] = useState(null);
  const [activeEvents, setActiveEvents] = useState([]);
  const [status, setStatus] = useState('Loading dashboard…');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiGet('/api/auth/me'),
      apiGet('/api/war/planning/summary'),
      apiGet('/api/war/events/active'),
    ])
      .then(([meRes, summaryRes, activeRes]) => {
        if (!active) return;
        setMe(meRes?.user || null);
        setSummary(summaryRes || null);
        setActiveEvents(Array.isArray(activeRes) ? activeRes : []);
        setStatus('Ready');
      })
      .catch(err => {
        if (!active) return;
        setStatus(err.message || 'Unable to load');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="page-shell">
      <div className="page-stack">
        <header className="page-header">
          <h1>War Commander</h1>
          <p className="muted">Fighter-clan operations dashboard</p>
        </header>

        <section className="card-shell">
          <h2>Session</h2>
          <p className="muted">{status}</p>
          {me && (
            <dl className="kv-grid">
              <div>
                <dt>User</dt>
                <dd>{me.name}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{me.email}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{me.role}</dd>
              </div>
            </dl>
          )}
        </section>

        <section className="card-shell">
          <h2>Planning Summary</h2>
          {summary ? (
            <dl className="kv-grid">
              <div>
                <dt>Active</dt>
                <dd>{summary.activeCount ?? 0}</dd>
              </div>
              <div>
                <dt>Ready</dt>
                <dd>{summary.readyCount ?? 0}</dd>
              </div>
              <div>
                <dt>Soon</dt>
                <dd>{summary.soonCount ?? 0}</dd>
              </div>
              <div>
                <dt>Overlap</dt>
                <dd>{summary.overlapCount ?? 0}</dd>
              </div>
            </dl>
          ) : (
            <p className="muted">Summary not available yet.</p>
          )}
        </section>

        <section className="card-shell">
          <h2>Active Events</h2>
          {activeEvents.length ? (
            <div className="list">
              {activeEvents.map((event) => (
                <div key={event._id} className="list-row">
                  <div>
                    <div className="list-title">{event.title}</div>
                    <div className="muted small">
                      {new Date(event.startsAt).toLocaleString()} →{' '}
                      {new Date(event.endsAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="pill">{event.status}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No active events yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
