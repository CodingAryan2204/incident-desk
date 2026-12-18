import { formatDuration } from '../utils/format.js';

export default function StatsBar({ stats }) {
  const items = [
    ['Open', stats?.byStatus.open],
    ['Investigating', stats?.byStatus.investigating],
    ['Active critical', stats?.activeBySeverity.critical],
    ['Average time to resolve', stats && formatDuration(stats.averageResolutionMs)],
  ];
  return (
    <dl className="stats">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value ?? '–'}</dd>
        </div>
      ))}
    </dl>
  );
}
