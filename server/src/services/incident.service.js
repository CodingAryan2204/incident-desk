import { ApiError } from '../middleware/errors.js';
import { Incident, SEVERITIES, STATUSES } from '../models/incident.model.js';

const ALLOWED_TRANSITIONS = {
  open: ['investigating', 'resolved'],
  investigating: ['resolved'],
  resolved: ['investigating'],
};

// Treat user input as plain text, so "a.b" or "(" cannot act as a regex.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function ensureFound(incident) {
  if (!incident) throw new ApiError(404, 'Incident not found');
  return incident;
}

// Shared by the list and the CSV export: same status/severity/search filters.
function buildFilter({ status, severity, search }) {
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { service: pattern }, { assignee: pattern }];
  }
  return filter;
}

export async function listIncidents({ status, severity, search, page, limit }) {
  const filter = buildFilter({ status, severity, search });

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .select('-timeline')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);
  return { items, page, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

// Same filters as the list, but returns every matching incident, not one page.
export async function exportIncidents({ status, severity, search }) {
  return Incident.find(buildFilter({ status, severity, search }))
    .select('-timeline')
    .sort({ createdAt: -1, _id: -1 })
    .lean();
}

export async function getIncident(id) {
  return ensureFound(await Incident.findById(id).lean());
}

export async function createIncident(data) {
  return Incident.create({ ...data, timeline: [{ type: 'created', message: 'Incident reported' }] });
}

export async function updateIncident(id, changes) {
  const options = { returnDocument: 'after', runValidators: true };
  return ensureFound(await Incident.findByIdAndUpdate(id, { $set: changes }, options).lean());
}

export async function changeStatus(id, { status, note }) {
  const current = await getIncident(id);
  if (!ALLOWED_TRANSITIONS[current.status].includes(status)) {
    throw new ApiError(409, `Cannot move an incident from ${current.status} to ${status}`);
  }

  const now = new Date();
  const summary = `Status changed from ${current.status} to ${status}`;
  const entry = { type: 'status', message: note ? `${summary}: ${note}` : summary, at: now };

  // Matching on the old status makes this safe if two people click at once:
  // only the first update matches, the second gets a 409.
  const updated = await Incident.findOneAndUpdate(
    { _id: id, status: current.status },
    { $set: { status, resolvedAt: status === 'resolved' ? now : null }, $push: { timeline: entry } },
    { returnDocument: 'after', runValidators: true }
  ).lean();
  if (!updated) throw new ApiError(409, 'This incident was just changed by someone else. Refresh and try again.');
  return updated;
}

export async function addNote(id, message) {
  const update = { $push: { timeline: { type: 'note', message, at: new Date() } } };
  const options = { returnDocument: 'after', runValidators: true };
  return ensureFound(await Incident.findByIdAndUpdate(id, update, options).lean());
}

export async function deleteIncident(id) {
  ensureFound(await Incident.findByIdAndDelete(id).lean());
}

const toCounts = (keys, groups) =>
  Object.fromEntries(keys.map((key) => [key, groups.find((group) => group._id === key)?.count ?? 0]));

export async function getStats() {
  const [result] = await Incident.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        activeBySeverity: [
          { $match: { status: { $ne: 'resolved' } } },
          { $group: { _id: '$severity', count: { $sum: 1 } } },
        ],
        resolution: [
          { $match: { status: 'resolved' } },
          { $group: { _id: null, averageMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } } } },
        ],
      },
    },
  ]);
  return {
    byStatus: toCounts(STATUSES, result.byStatus),
    activeBySeverity: toCounts(SEVERITIES, result.activeBySeverity),
    averageResolutionMs: result.resolution[0]?.averageMs ?? null,
  };
}
