import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Incident } from '../src/models/incident.model.js';

// Each run gets its own database, so tests never touch development data.
const TEST_URI = process.env.TEST_MONGODB_URI || `mongodb://127.0.0.1:27017/incident_desk_test_${process.pid}`;
const BASE = '/api/incidents';
const valid = { title: 'Login page is down', service: 'auth-api', severity: 'high' };

const create = async (overrides = {}) => {
  const res = await request(app).post(BASE).send({ ...valid, ...overrides });
  assert.equal(res.status, 201);
  return res.body;
};
const setStatus = (id, body) => request(app).patch(`${BASE}/${id}/status`).send(body);

before(async () => {
  assert.match(TEST_URI, /test/, 'Refusing to run: the test database name must contain "test"');
  await connectDatabase(TEST_URI);
});
beforeEach(() => Incident.deleteMany({}));
after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
});

test('creates an incident and stores it in MongoDB', async () => {
  const body = await create({ title: '  Login page is down  ' });
  const stored = await Incident.findById(body._id).lean();
  assert.equal(stored.title, 'Login page is down');
  assert.equal(stored.status, 'open');
  assert.equal(stored.timeline[0].type, 'created');
});

test('rejects invalid input with a message per field', async () => {
  const res = await request(app).post(BASE).send({ title: 'abc', severity: 'urgent' });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['service', 'severity', 'title']);
  assert.equal(await Incident.countDocuments(), 0);
});

test('ignores protected fields sent by the client', async () => {
  const body = await create({ status: 'resolved', resolvedAt: new Date() });
  assert.equal(body.status, 'open');
  assert.equal(body.resolvedAt, null);
});

test('follows the status workflow and records it on the timeline', async () => {
  const { _id } = await create();
  assert.equal((await setStatus(_id, { status: 'investigating' })).status, 200);

  const resolved = await setStatus(_id, { status: 'resolved', note: 'Restarted the pods' });
  assert.equal(resolved.status, 200);
  assert.ok(resolved.body.resolvedAt);
  assert.match(resolved.body.timeline.at(-1).message, /Restarted the pods/);

  const reopened = await setStatus(_id, { status: 'investigating' });
  assert.equal(reopened.body.resolvedAt, null);
  assert.equal(reopened.body.timeline.length, 4);
});

test('requires a note to resolve and blocks invalid transitions', async () => {
  const { _id } = await create();
  const noNote = await setStatus(_id, { status: 'resolved' });
  assert.equal(noNote.status, 400);
  assert.ok(noNote.body.error.fields.note);
  assert.equal((await setStatus(_id, { status: 'open' })).status, 409);
});

test('only one of two simultaneous status changes succeeds', async () => {
  const { _id } = await create();
  const body = { status: 'investigating' };
  const results = await Promise.all([setStatus(_id, body), setStatus(_id, body)]);
  assert.deepEqual(results.map((res) => res.status).sort(), [200, 409]);
  assert.equal((await Incident.findById(_id)).timeline.length, 2);
});

test('filters, searches and paginates', async () => {
  await create({ title: 'Payments failing', severity: 'critical' });
  await create({ title: 'Slow (p95) latency', service: 'search' });
  await create({ title: 'Disk almost full', service: 'logs' });

  const bySeverity = await request(app).get(BASE).query({ severity: 'critical' });
  assert.equal(bySeverity.body.total, 1);

  const bySearch = await request(app).get(BASE).query({ search: '(P95)' });
  assert.equal(bySearch.body.items[0].service, 'search');

  const pageTwo = await request(app).get(BASE).query({ limit: 2, page: 2 });
  assert.equal(pageTwo.body.pages, 2);
  assert.equal(pageTwo.body.items.length, 1);
  assert.equal(pageTwo.body.items[0].title, 'Payments failing');
});

test('rejects bad query values', async () => {
  for (const query of ['status=nope', 'page=0', 'limit=999', 'search=a&search=b']) {
    assert.equal((await request(app).get(`${BASE}?${query}`)).status, 400, query);
  }
});

test('edits details, adds notes and deletes', async () => {
  const { _id } = await create();
  const edited = await request(app).patch(`${BASE}/${_id}`).send({ assignee: 'Asha' });
  assert.equal(edited.body.assignee, 'Asha');
  assert.equal(edited.body.title, valid.title);

  const noted = await request(app).post(`${BASE}/${_id}/notes`).send({ message: 'Checking logs' });
  assert.equal(noted.status, 201);
  assert.equal(noted.body.timeline.at(-1).message, 'Checking logs');
  assert.equal((await request(app).post(`${BASE}/${_id}/notes`).send({ message: ' ' })).status, 400);

  assert.equal((await request(app).delete(`${BASE}/${_id}`)).status, 204);
  assert.equal((await request(app).get(`${BASE}/${_id}`)).status, 404);
});

test('calculates counts and average resolution time', async () => {
  const empty = await request(app).get(`${BASE}/stats`);
  assert.equal(empty.body.averageResolutionMs, null);

  await create({ severity: 'critical' });
  const createdAt = new Date('2026-01-01T10:00:00Z');
  const resolvedAt = new Date('2026-01-01T12:00:00Z');
  await Incident.create({ ...valid, status: 'resolved', createdAt, resolvedAt });

  const { body } = await request(app).get(`${BASE}/stats`);
  assert.deepEqual(body.byStatus, { open: 1, investigating: 0, resolved: 1 });
  assert.equal(body.activeBySeverity.critical, 1);
  assert.equal(body.activeBySeverity.high, 0);
  assert.equal(body.averageResolutionMs, 2 * 60 * 60 * 1000);
});

test('returns clear errors for bad ids, bad JSON and unknown routes', async () => {
  assert.equal((await request(app).get(`${BASE}/not-an-id`)).status, 400);
  const badJson = await request(app).post(BASE).set('Content-Type', 'application/json').send('{oops');
  assert.equal(badJson.status, 400);
  assert.equal((await request(app).get('/api/nothing')).status, 404);
});
