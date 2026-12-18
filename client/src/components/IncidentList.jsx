import { formatDate } from '../utils/format.js';
import Badge from './Badge.jsx';

export default function IncidentList({ result, selectedId, onSelect, onPageChange }) {
  if (!result) return <p className="empty">Loading incidents…</p>;
  if (result.items.length === 0) return <p className="empty">No incidents match. Change the filters or report a new one.</p>;

  return (
    <>
      <ul className="incident-list">
        {result.items.map((incident) => (
          <li key={incident._id}>
            <button
              type="button"
              className="incident-row"
              aria-current={incident._id === selectedId}
              onClick={() => onSelect(incident._id)}
            >
              <span className="row-title">{incident.title}</span>
              <span className="row-badges">
                <Badge value={incident.severity} />
                <Badge value={incident.status} />
              </span>
              <span className="row-meta">
                {incident.service} · {incident.assignee || 'Unassigned'} · {formatDate(incident.createdAt)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {result.pages > 1 && (
        <nav className="pagination" aria-label="Pages">
          <button type="button" disabled={result.page <= 1} onClick={() => onPageChange(result.page - 1)}>Previous</button>
          <span>Page {result.page} of {result.pages}</span>
          <button type="button" disabled={result.page >= result.pages} onClick={() => onPageChange(result.page + 1)}>Next</button>
        </nav>
      )}
    </>
  );
}
