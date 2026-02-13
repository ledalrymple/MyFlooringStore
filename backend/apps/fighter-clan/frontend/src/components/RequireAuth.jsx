import { useEffect, useState } from 'react';
import { fetchMe } from '../lib/api.js';

export default function RequireAuth({ children }) {
  const [status, setStatus] = useState({ loading: true, user: null });

  useEffect(() => {
    let active = true;
    fetchMe()
      .then(user => {
        if (!active) return;
        if (!user) {
          window.location.href = '/login/';
          return;
        }
        setStatus({ loading: false, user });
      })
      .catch(() => {
        if (!active) return;
        window.location.href = '/login/';
      });
    return () => {
      active = false;
    };
  }, []);

  if (status.loading) {
    return (
      <div className="page-shell">
        <div className="page-stack">
          <h1>Loading…</h1>
          <p>Checking session.</p>
        </div>
      </div>
    );
  }

  return children;
}
