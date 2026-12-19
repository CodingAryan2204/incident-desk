import { useEffect, useState } from 'react';
import { capitalize, SEVERITIES, STATUSES } from '../utils/format.js';
import { exportUrl } from '../api/incidents.js';

function FilterSelect({ label, value, options, onChange }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{label}: all</option>
      {options.map((option) => (
        <option key={option} value={option}>{capitalize(option)}</option>
      ))}
    </select>
  );
}

export default function Filters({ filters, onChange }) {
  const [search, setSearch] = useState(filters.search);

  // Wait until typing pauses, so there is not one request per key press.
  useEffect(() => {
    if (search === filters.search) return undefined;
    const timer = setTimeout(() => onChange({ search }), 300);
    return () => clearTimeout(timer);
  }, [search, filters.search, onChange]);

  return (
    <div className="filters">
      <input
        type="search"
        aria-label="Search incidents"
        placeholder="Search title, service or assignee"
        maxLength={100}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <FilterSelect label="Status" value={filters.status} options={STATUSES} onChange={(status) => onChange({ status })} />
      <FilterSelect label="Severity" value={filters.severity} options={SEVERITIES} onChange={(severity) => onChange({ severity })} />
      <a className="export-link" href={exportUrl(filters)} download>Export CSV</a>
    </div>
  );
}
