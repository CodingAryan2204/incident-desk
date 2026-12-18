import { useState } from 'react';
import { capitalize, SEVERITIES } from '../utils/format.js';

const EMPTY = { title: '', service: '', severity: 'medium', assignee: '', description: '' };

function Field({ label, error, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

/** Used for both reporting and editing. onSubmit must return a promise. */
export default function IncidentForm({ incident, onSubmit, onCancel }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(Object.keys(EMPTY).map((key) => [key, incident?.[key] ?? EMPTY[key]]))
  );
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const bind = (name) => ({
    value: values[name],
    onChange: (event) => setValues((current) => ({ ...current, [name]: event.target.value })),
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit(values);
    } catch (caught) {
      setError(caught);
      setSaving(false);
    }
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <h2>{incident ? 'Edit incident' : 'Report an incident'}</h2>
      {error && <p className="alert" role="alert">{error.message}</p>}
      <Field label="Title" error={error?.fields?.title}>
        <input required minLength={5} maxLength={120} autoFocus {...bind('title')} />
      </Field>
      <div className="field-row">
        <Field label="Affected service" error={error?.fields?.service}>
          <input required maxLength={60} {...bind('service')} />
        </Field>
        <Field label="Severity" error={error?.fields?.severity}>
          <select {...bind('severity')}>
            {SEVERITIES.map((severity) => <option key={severity} value={severity}>{capitalize(severity)}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Assignee (optional)" error={error?.fields?.assignee}>
        <input maxLength={60} {...bind('assignee')} />
      </Field>
      <Field label="Description (optional)" error={error?.fields?.description}>
        <textarea rows={4} maxLength={2000} {...bind('description')} />
      </Field>
      <div className="actions">
        <button className="primary" disabled={saving}>{saving ? 'Saving…' : incident ? 'Save changes' : 'Report incident'}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
