import { useEffect, useState } from 'react';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api.js';

export default function Notes() {
  const [notes, setNotes] = useState([]);
  const [text, setText] = useState('');
  const [status, setStatus] = useState('Loading notes…');

  const load = () => {
    setStatus('Loading notes…');
    apiGet('/api/war/notes')
      .then((data) => {
        setNotes(Array.isArray(data) ? data : []);
        setStatus('Ready');
      })
      .catch((err) => setStatus(err.message || 'Failed to load'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setStatus('Creating note…');
    try {
      await apiPost('/api/war/notes', { body: text });
      setText('');
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to create');
    }
  };

  const togglePin = async (id) => {
    setStatus('Updating note…');
    try {
      await apiPatch(`/api/war/notes/${id}/pin`, {});
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to update');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this note?')) return;
    setStatus('Deleting note…');
    try {
      await apiDelete(`/api/war/notes/${id}`);
      load();
    } catch (err) {
      setStatus(err.message || 'Failed to delete');
    }
  };

  return (
    <div className="page-shell">
      <div className="page-stack">
        <header className="page-header">
          <h1>Notes</h1>
          <p className="muted">{status}</p>
        </header>

        <section className="card-shell">
          <h2>Add Note</h2>
          <form className="form-grid" onSubmit={handleSubmit}>
            <label>
              Note
              <textarea
                rows="4"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Capture intel, reminders, or instructions."
              />
            </label>
            <button type="submit" className="button primary">
              Save note
            </button>
          </form>
        </section>

        <section className="card-shell">
          <h2>All Notes</h2>
          {notes.length ? (
            <div className="list">
              {notes.map((note) => (
                <div className="list-row" key={note._id}>
                  <div>
                    <div className="list-title">{note.title || 'Note'}</div>
                    <div className="muted small">{note.body || note.text}</div>
                  </div>
                  <div className="row">
                    <button
                      className="button ghost"
                      type="button"
                      onClick={() => togglePin(note._id)}
                    >
                      {note.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button
                      className="button danger"
                      type="button"
                      onClick={() => handleDelete(note._id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No notes yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
