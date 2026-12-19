const BASE = '/api/incidents';

async function request(path, { body, ...options } = {}) {
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...options,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Cannot reach the server. Check that the API is running.');
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const error = new Error(data?.error?.message ?? 'The server is unavailable. Check that the API is running.');
    error.fields = data?.error?.fields ?? {};
    throw error;
  }
  return data;
}

export function listIncidents(filters, signal) {
  const used = Object.entries(filters).filter(([, value]) => value !== '');
  return request(`?${new URLSearchParams(used)}`, { signal });
}
export const getStats = (signal) => request('/stats', { signal });
export const getIncident = (id, signal) => request(`/${id}`, { signal });
export const createIncident = (body) => request('', { method: 'POST', body });
export const updateIncident = (id, body) => request(`/${id}`, { method: 'PATCH', body });
export function exportUrl({ search, status, severity }) {
  const used = Object.entries({ search, status, severity }).filter(([, value]) => value !== '');
  return `${BASE}/export?${new URLSearchParams(used)}`;
}
export const changeStatus = (id, body) => request(`/${id}/status`, { method: 'PATCH', body });
export const addNote = (id, message) => request(`/${id}/notes`, { method: 'POST', body: { message } });
export const deleteIncident = (id) => request(`/${id}`, { method: 'DELETE' });
