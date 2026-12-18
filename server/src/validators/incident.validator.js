import mongoose from 'mongoose';
import { ApiError } from '../middleware/errors.js';
import { SEVERITIES, STATUSES } from '../models/incident.model.js';

const TEXT_RULES = {
  title: { label: 'Title', min: 5, max: 120 },
  service: { label: 'Service', min: 1, max: 60 },
  description: { label: 'Description', min: 0, max: 2000 },
  assignee: { label: 'Assignee', min: 0, max: 60 },
};

function checkText(value, { label, min, max }) {
  if (typeof value !== 'string') return `${label} must be text`;
  const { length } = value.trim();
  if (length < min) return min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`;
  if (length > max) return `${label} must be at most ${max} characters`;
  return null;
}

function requireObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }
}

function throwIfInvalid(fields) {
  if (Object.keys(fields).length > 0) throw new ApiError(400, 'Validation failed', fields);
}

/**
 * Returns only the known fields, so a client cannot set status, resolvedAt or
 * timeline directly. With partial=true, missing fields are left alone.
 */
export function parseIncident(body, { partial = false } = {}) {
  requireObject(body);
  const data = {};
  const errors = {};

  for (const [name, rule] of Object.entries(TEXT_RULES)) {
    const optional = partial || rule.min === 0;
    if (body[name] === undefined && optional) continue;
    const message = checkText(body[name] ?? '', rule);
    if (message) errors[name] = message;
    else data[name] = (body[name] ?? '').trim();
  }

  if (body.severity !== undefined || !partial) {
    if (SEVERITIES.includes(body.severity)) data.severity = body.severity;
    else errors.severity = `Severity must be one of: ${SEVERITIES.join(', ')}`;
  }

  throwIfInvalid(errors);
  if (Object.keys(data).length === 0) throw new ApiError(400, 'No editable fields were provided');
  return data;
}

export function parseNote(body) {
  requireObject(body);
  const message = checkText(body.message ?? '', { label: 'Note', min: 1, max: 900 });
  throwIfInvalid(message ? { message } : {});
  return body.message.trim();
}

export function parseStatusChange(body) {
  requireObject(body);
  const errors = {};
  if (!STATUSES.includes(body.status)) errors.status = `Status must be one of: ${STATUSES.join(', ')}`;

  // Closing an incident without saying how it was fixed defeats the purpose of the log.
  const min = body.status === 'resolved' ? 1 : 0;
  const noteError = checkText(body.note ?? '', { label: 'Resolution note', min, max: 900 });
  if (noteError) errors.note = noteError;

  throwIfInvalid(errors);
  return { status: body.status, note: (body.note ?? '').trim() };
}

function positiveInt(value, fallback, max, name) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > max) {
    throw new ApiError(400, `${name} must be a whole number from 1 to ${max}`);
  }
  return number;
}

export function parseListQuery(query) {
  const { status, severity, search } = query;
  if (status !== undefined && !STATUSES.includes(status)) throw new ApiError(400, 'Unknown status filter');
  if (severity !== undefined && !SEVERITIES.includes(severity)) throw new ApiError(400, 'Unknown severity filter');
  if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
    throw new ApiError(400, 'Search must be text of at most 100 characters');
  }
  return {
    status,
    severity,
    search: search?.trim(),
    page: positiveInt(query.page, 1, 100000, 'page'),
    limit: positiveInt(query.limit, 10, 50, 'limit'),
  };
}

export function validateId(req, res, next, id) {
  if (!mongoose.isObjectIdOrHexString(id)) return next(new ApiError(400, 'Invalid incident id'));
  return next();
}
