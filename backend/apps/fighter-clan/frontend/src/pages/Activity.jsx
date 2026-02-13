import { useEffect, useState } from 'react';
import { apiGet } from '../lib/api.js';

export default function Activity() {
  const [activity, setActivity] = useState([]);
  const [status, setStatus] = useState('Loading activity…');

  useEffect(() => {
    setStatus('Loading activity…');
    apiGet('/api/war/activity')
      .then((data) => {
        setActivity(Array.isArray(data) ? data : []);
        setStatus('Ready');
      })
      .catch((err) => setStatus(err.message || 'Failed to load'));
  }, []);

  return (
    <div className="page-shell">
      <div className="page-stack">
        <header className="page-header">
          <h1>Activity</h1>
          <p className="muted">{status}</p>
        </header>

        <section className="card-shell">
          {activity.length ? (
            <div className="list">
              {activity.map((item) => (
                <div className="list-row" key={item._id}>
                  <div>
                    <div className="list-title">{item.summary || item.action}</div>
                    <div className="muted small">
                      {new Date(item.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="pill">{item.entityType || 'event'}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No activity yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
