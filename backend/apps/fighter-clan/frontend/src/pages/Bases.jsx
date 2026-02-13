import { useEffect, useState } from 'react';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api.js';

const emptyForm = {
  name: '',
  server: '',
  faction: 'Unknown',
  level: 1,
  homeSector: '',
};

export default function Bases() {
  const [bases, setBases] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [status, setStatus] = useState('Loading bases…');
  const [archived, setArchived] = useState(false);

  const load = () => {
    setStatus('Loading bases…');
    apiGet(`/api/war/bases?archived=${archived ? 'true' : 'false'}`)
      .then((data) => {
        setBases(Array.isArray(data) ? data : []);
        setStatus('Ready');
      })
      .catch((err) => setStatus(err.message || 'Failed to load'));
  };

  useEffect(() => {
    load();
  }, [archived]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('Creating base…');
    try {
      await apiPost('/api/war/bases', {
        name: form.name,
        server: form.server || undefined,
        faction: form.faction,
        level: Number(form.level) || 1,
        homeSector: form.homeSector || undefined,
      });
      setForm(emptyForm);
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to create');
    }
  };

  const handleArchive = async (id) => {
    setStatus('Archiving base…');
    try {
      await apiPatch(`/api/war/bases/${id}/archive`, {});
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to archive');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this base?')) return;
    setStatus('Deleting base…');
    try {
      await apiDelete(`/api/war/bases/${id}`);
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to delete');
    }
  };

  return (
    <div className="page-shell">
      <div className="page-stack">
        <header className="page-header">
          <h1>Bases</h1>
          <p className="muted">{status}</p>
        </header>

        <section className="card-shell">
          <h2>Create Base</h2>
          <form className="form-grid" onSubmit={handleSubmit}>
            <label>
              Name
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label>
              Server
              <input
                value={form.server}
                onChange={(e) => setForm({ ...form, server: e.target.value })}
              />
            </label>
            <label>
              Faction
              <select
                value={form.faction}
                onChange={(e) => setForm({ ...form, faction: e.target.value })}
              >
                <option>Unknown</option>
                <option>Iron Guard</option>
                <option>Spartan</option>
              </select>
            </label>
            <label>
              Level
              <input
                type="number"
                min="1"
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
              />
            </label>
            <label>
              Home Sector
              <input
                value={form.homeSector}
                onChange={(e) => setForm({ ...form, homeSector: e.target.value })}
              />
            </label>
            <button type="submit" className="button primary">
              Add base
            </button>
          </form>
        </section>

        <section className="card-shell">
          <div className="row-between">
            <h2>{archived ? 'Archived Bases' : 'Active Bases'}</h2>
            <button
              className="button ghost"
              type="button"
              onClick={() => setArchived((value) => !value)}
            >
              {archived ? 'Show active' : 'Show archived'}
            </button>
          </div>

          {bases.length ? (
            <div className="table">
              {bases.map((base) => (
                <div className="table-row" key={base._id}>
                  <div>
                    <div className="list-title">{base.name}</div>
                    <div className="muted small">
                      {base.faction} · Lv {base.level} · {base.server || 'Unknown server'}
                    </div>
                  </div>
                  <div className="row">
                    {!archived && (
                      <button
                        className="button ghost"
                        type="button"
                        onClick={() => handleArchive(base._id)}
                      >
                        Archive
                      </button>
                    )}
                    <button
                      className="button danger"
                      type="button"
                      onClick={() => handleDelete(base._id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No bases yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
