import * as incidents from '../services/incident.service.js';
import { parseIncident, parseListQuery, parseNote, parseStatusChange } from '../validators/incident.validator.js';

// Express 5 forwards rejected promises to the error handler, so no try/catch is needed here.
export async function list(req, res) {
  res.json(await incidents.listIncidents(parseListQuery(req.query)));
}

export async function stats(req, res) {
  res.json(await incidents.getStats());
}

export async function get(req, res) {
  res.json(await incidents.getIncident(req.params.id));
}

export async function create(req, res) {
  res.status(201).json(await incidents.createIncident(parseIncident(req.body)));
}

export async function update(req, res) {
  res.json(await incidents.updateIncident(req.params.id, parseIncident(req.body, { partial: true })));
}

export async function changeStatus(req, res) {
  res.json(await incidents.changeStatus(req.params.id, parseStatusChange(req.body)));
}

export async function addNote(req, res) {
  res.status(201).json(await incidents.addNote(req.params.id, parseNote(req.body)));
}

export async function remove(req, res) {
  await incidents.deleteIncident(req.params.id);
  res.status(204).end();
}
