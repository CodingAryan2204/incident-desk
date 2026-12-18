export const SEVERITIES = ['critical', 'high', 'medium', 'low'];
export const STATUSES = ['open', 'investigating', 'resolved'];

export const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

export function formatDate(value) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDuration(ms) {
  if (ms === null) return '–';
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return '< 1 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}
