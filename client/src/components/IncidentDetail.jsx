import { useEffect, useState } from 'react';
import * as api from '../api/incidents.js';
import { formatDate, formatDuration } from '../utils/format.js';
import Badge from './Badge.jsx';
import IncidentForm from './IncidentForm.jsx';

/** The parent sets key={id}, so all of this state resets when the selection changes. */
export default function IncidentDetail({ id, onChanged, onDeleted }) {
  const [incident, setIncident] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.getIncident(id, controller.signal)
      .then(setIncident)
      .catch((caught) => caught.name !== 'AbortError' && setError(caught.message));
    return () => controller.abort();
  }, [id]);

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      setIncident(await action());
      setNote('');
      onChanged();
    } catch (caught) {
      setError(Object.values(caught.fields ?? {})[0] ?? caught.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm('Delete this incident and its timeline? This cannot be undone.')) return;
    setBusy(true);
    try {
      await api.deleteIncident(id);
      onDeleted();
    } catch (caught) {
      setError(caught.message);
      setBusy(false);
    }
  }

  if (!incident) {
    return <section className="panel">{error ? <p className="alert" role="alert">{error}</p> : <p>Loading…</p>}</section>;
  }

  if (editing) {
    return (
      <IncidentForm
        incident={incident}
        onCancel={() => setEditing(false)}
        onSubmit={async (values) => {
          setIncident(await api.updateIncident(id, values));
          setEditing(false);
          onChanged();
        }}
      />
    );
  }

  const text = note.trim();
  const changeStatus = (status) => run(() => api.changeStatus(id, { status, note: text }));

  return (
    <section className="panel" aria-label="Incident details">
      <div className="row-badges">
        <Badge value={incident.severity} />
        <Badge value={incident.status} />
      </div>
      <h2>{incident.title}</h2>
      <p className="row-meta">
        {incident.service} · {incident.assignee || 'Unassigned'} · Reported {formatDate(incident.createdAt)}
      </p>
      {incident.description && <p className="description">{incident.description}</p>}
      {incident.resolvedAt && (
        <p>Resolved in {formatDuration(new Date(incident.resolvedAt) - new Date(incident.createdAt))}</p>
      )}

      {error && <p className="alert" role="alert">{error}</p>}
      <label className="field">
        <span>{incident.status === 'resolved' ? 'Add a note' : 'Add a note (required to resolve)'}</span>
        <textarea rows={3} maxLength={900} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <div className="actions">
        {incident.status === 'open' && (
          <button type="button" className="primary" disabled={busy} onClick={() => changeStatus('investigating')}>Start investigating</button>
        )}
        {incident.status === 'resolved' ? (
          <button type="button" disabled={busy} onClick={() => changeStatus('investigating')}>Reopen</button>
        ) : (
          <button type="button" disabled={busy || !text} onClick={() => changeStatus('resolved')}>Resolve with note</button>
        )}
        <button type="button" disabled={busy || !text} onClick={() => run(() => api.addNote(id, text))}>Add note</button>
      </div>

      <h3>Timeline</h3>
      <ol className="timeline">
        {incident.timeline.toReversed().map((entry, index) => (
          <li key={incident.timeline.length - index}>
            <time dateTime={entry.at}>{formatDate(entry.at)}</time>
            <p>{entry.message}</p>
          </li>
        ))}
      </ol>

      <div className="actions">
        <button type="button" disabled={busy} onClick={() => setEditing(true)}>Edit details</button>
        <button type="button" className="danger" disabled={busy} onClick={handleDelete}>Delete</button>
      </div>
    </section>
  );
}
