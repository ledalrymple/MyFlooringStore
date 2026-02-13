import { useState } from 'react';
import { apiPost } from '../lib/api.js';

export default function Tools() {
  const [status, setStatus] = useState('Ready');
  const [preview, setPreview] = useState(null);
  const [payload, setPayload] = useState('');

  const handleExport = async () => {
    setStatus('Exporting…');
    try {
      const res = await fetch('/api/war/export', { credentials: 'include' });
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `war-commander-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setStatus('Exported.');
    } catch (err) {
      setStatus('Export failed.');
    }
  };

  const handlePreview = async () => {
    setStatus('Previewing import…');
    try {
      const body = payload ? JSON.parse(payload) : {};
      const data = await apiPost('/api/war/import/preview', body);
      setPreview(data);
      setStatus('Preview ready.');
    } catch (err) {
      setStatus(err.message || 'Preview failed.');
    }
  };

  const handleApply = async () => {
    if (!window.confirm('Apply this import?')) return;
    setStatus('Applying import…');
    try {
      const body = payload ? JSON.parse(payload) : {};
      const data = await apiPost('/api/war/import/apply', body);
      setPreview(data);
      setStatus('Import applied.');
    } catch (err) {
      setStatus(err.message || 'Import failed.');
    }
  };

  return (
    <div className="page-shell">
      <div className="page-stack">
        <header className="page-header">
          <h1>Tools</h1>
          <p className="muted">{status}</p>
        </header>

        <section className="card-shell">
          <h2>Backup</h2>
          <p className="muted">Export a full JSON backup of your data.</p>
          <button className="button primary" type="button" onClick={handleExport}>
            Export backup
          </button>
        </section>

        <section className="card-shell">
          <h2>Import</h2>
          <p className="muted">Paste a JSON backup to preview or apply.</p>
          <textarea
            rows="10"
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            placeholder="Paste backup JSON here"
          />
          <div className="row">
            <button className="button ghost" type="button" onClick={handlePreview}>
              Preview
            </button>
            <button className="button danger" type="button" onClick={handleApply}>
              Apply
            </button>
          </div>
          {preview && (
            <pre className="code-block">{JSON.stringify(preview, null, 2)}</pre>
          )}
        </section>
      </div>
    </div>
  );
}
