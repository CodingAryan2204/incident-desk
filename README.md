# Incident Desk

A small MERN application for logging service outages, tracking the fix, and keeping a record of what happened.

**The problem:** small teams often handle outages in chat. Afterwards it is hard to see who was working on what, what was tried, or how long the fix took. Incident Desk keeps each outage in one place with a timeline.

![Incident list and detail](docs/screenshots/incident-detail.png)

## Features

- Report, edit and delete incidents with a service, severity and assignee
- Status workflow: open → investigating → resolved, with reopening
- A note is required to resolve, so the fix is always recorded
- Timeline of every status change and note
- Search, status and severity filters, and pagination
- Summary of open work and average time to resolve
- Validation on the server, with messages shown beside the form fields
- Layout that works on phones

| Report form | Mobile |
| --- | --- |
| ![Report form](docs/screenshots/report-form.png) | ![Mobile view](docs/screenshots/mobile.png) |

## Technologies

- **MongoDB** with Mongoose 9
- **Express** 5 on **Node.js**
- **React** with Vite and plain CSS
- **Tests:** the Node.js test runner and Supertest

## Architecture

```
React (5173) → /api proxy → Express routes → controllers → services → Mongoose → MongoDB
```

```
server/src/
  routes/       URL to controller mapping
  controllers/  read the request, send the response
  validators/   check and clean input
  services/     business rules and database queries
  models/       Mongoose schema
  middleware/   error handling
client/src/
  api/          all HTTP calls
  components/   UI components
  utils/        formatting helpers
  App.jsx       shared state and data loading
```

### API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API and database status |
| GET | `/api/incidents` | List; accepts `status`, `severity`, `search`, `page`, `limit` |
| POST | `/api/incidents` | Create |
| GET | `/api/incidents/stats` | Counts and average resolution time |
| GET | `/api/incidents/:id` | One incident with its timeline |
| PATCH | `/api/incidents/:id` | Edit details |
| PATCH | `/api/incidents/:id/status` | Change status: `{ "status", "note" }` |
| POST | `/api/incidents/:id/notes` | Add a note: `{ "message" }` |
| DELETE | `/api/incidents/:id` | Delete |

Errors have the form `{ "error": { "message", "fields" } }`. The API uses 400 for invalid input, 404 for missing records and 409 for status changes that are not allowed.

## Setup

You need Node.js 20.19+ (or 22.12+) and MongoDB running locally, or a MongoDB Atlas connection string.

```bash
git clone https://github.com/CodingAryan2204/incident-desk.git
cd incident-desk

cd server
npm install
cp .env.example .env   # edit MONGODB_URI if you use Atlas
npm run seed           # optional sample data

cd ../client
npm install
```

## Run

Use two terminals:

```bash
cd server
npm run dev
```

```bash
cd client
npm run dev
```

Open http://localhost:5173.

## Tests

```bash
cd server
npm test
```

The API tests run against a separate temporary MongoDB database, which is dropped afterwards. They cover creation, validation, the status workflow, simultaneous updates, filtering, pagination, statistics and error responses. The UI workflow was also checked in a browser, but there are no automated UI tests in this repository.

## Known limitations

- There is no login, so anyone who can reach the app can edit incidents. Do not expose it publicly as it is.
- The selected incident is not in the URL, so it cannot be linked to.
- Lists do not update live when someone else makes a change.
- Edits to details are not recorded on the timeline.
- Search uses a regular expression and scans the collection, which would be slow with very large data.
- Average time to resolve counts from creation to the latest resolution, including any time before reopening.

## AI development experience

The initial version was built with help from Claude Code. Code0 was then used for the activities below.

<!-- TODO: complete after doing the work in Code0. Describe only what really happened. -->

### 1. Understanding the resolve workflow

- **What I asked Code0:** "Trace what happens from clicking "Resolve with note" to the MongoDB update. Name each file and function in order. Do not change any code."
- **How it helped:** It mapped the request from the React button to the database, and explained how the update avoids conflicts.
- **What I verified myself:** I opened the validator and service code. Code0's table did not list the ID check (`validateId`) or the note check (`parseStatusChange`) as separate steps.
- **Outcome:** I understood that a request is checked three times before MongoDB is updated: the ID, the note, and whether the status change is allowed. No code was changed.

Code0's answer, summarised:

| Step | File | What runs |
| --- | --- | --- |
| 1 | `client/src/components/IncidentDetail.jsx` | The button calls `changeStatus('resolved')` |
| 2 | `client/src/components/IncidentDetail.jsx` | `changeStatus` calls `api.changeStatus` with the note |
| 3 | `client/src/api/incidents.js` | `changeStatus` sends `PATCH /:id/status` |
| 4 | `server/src/routes/incident.routes.js` | The route calls `controller.changeStatus` |
| 5 | `server/src/controllers/incident.controller.js` | `changeStatus` parses the body and calls the service |
| 6 | `server/src/services/incident.service.js` | `changeStatus` runs `findOneAndUpdate` |
| 7 | `server/src/models/incident.model.js` | The `Incident` model and its schema |

It also explained that the update matches on the old status, so it only succeeds if nobody else has changed the incident since it was read.

![Code0 tracing the resolve workflow](docs/screenshots/code0-trace.png)

### 2. TODO: activity name

- **What I asked Code0:** TODO
- **How it helped:** TODO
- **What I verified myself:** TODO
- **Outcome (with commit link):** TODO

### 3. TODO: activity name

- **What I asked Code0:** TODO
- **How it helped:** TODO
- **What I verified myself:** TODO
- **Outcome (with commit link):** TODO
