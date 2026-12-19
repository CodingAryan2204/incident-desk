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
- CSV export of the filtered incidents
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
| GET | `/api/incidents/export` | Download as CSV; accepts `status`, `severity`, `search` |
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
- The CSV export has no automated tests yet. Names in non-Latin scripts may look garbled if the file is opened directly in Excel.
- Average time to resolve counts from creation to the latest resolution, including any time before reopening.

## AI development experience

The initial version was built with help from Claude Code. Code0 was then used for the activities below.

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

### 2. Adding the CSV export API

- **What I asked Code0:** Add a `GET /api/incidents/export` endpoint that uses the same filters as the list, returns every matching incident, escapes CSV values, prevents spreadsheet formula injection, and follows the existing project structure.
- **How it helped:** It wrote the route, the controller function and the service function, and moved the filter code into one shared `buildFilter` helper when asked.
- **What I verified myself:** I reviewed each edit before allowing it, with Claude Code as a second reviewer, and rejected the ones with problems (listed below). I then opened the exported file in Excel and saw all four sample incidents in the right columns. The 11 existing API tests still pass. Claude Code also ran a separate check of the filters, escaping, formula handling and exports of more than 10 incidents.
- **Outcome:** The export works with the status, severity and search filters. Commit: [`4b420ff`](https://github.com/CodingAryan2204/incident-desk/commit/4b420ffb644dde879bdbb5ad42c8bc24c79ed4e8).

Problems found before the code was accepted:

| Code0's first version | Why it was a problem | Fix |
| --- | --- | --- |
| Put `/export` below `/:id` | Express would read "export" as an incident ID and return a 400 error | Moved it above `/:id` |
| Only put quotes around cells starting with `=` | Spreadsheets remove the quotes and still run the formula | Add an apostrophe first. Code0 repeated the mistake, so I gave it the corrected function |
| Sorted by `_id: -id` | `id` is not defined, so every export would have failed | Changed to `_id: -1` |
| Copied the filter code | The list and the export could drift apart | Both now use `buildFilter` |

**Rejected: the route was in the wrong place**

![Code0 adding the export route below the id route](docs/screenshots/code0-export-route-rejected.png)

**Rejected: quotes alone do not stop formulas**

![Code0's first version of escapeCsv](docs/screenshots/code0-export-formula-rejected.png)

**Accepted: the corrected function**

![The corrected escapeCsv function](docs/screenshots/code0-export-formula-fixed.png)

**Rejected: undefined `id` in the sort**

![Code0's export query with the sort bug](docs/screenshots/code0-export-sort-rejected.png)

**The exported file in Excel**

![Exported incidents opened in Excel](docs/screenshots/export-in-excel.png)

### 3. Adding the Export CSV link to the React app

- **What I asked Code0:** Add an "Export CSV" link beside the filters, with a helper that builds the link from the current search, status and severity but not the page number.
- **How it helped:** It added the `exportUrl` helper, put the link in `Filters.jsx`, and reused the existing button style instead of writing a separate one.
- **What I verified myself:** I reviewed each edit before allowing it, with Claude Code as a second reviewer. Code0's first version of `exportUrl` included the page number, and it was corrected before I committed it. I then opened the app and checked that the link appears beside the filters. Claude Code also ran browser checks: the download had all 4 sample incidents with no filter, 2 with the status set to open, and 2 when searching for "Priya".
- **Outcome:** Users can download the incidents they have filtered from the page. Commit: [`83dbfe8`](https://github.com/CodingAryan2204/incident-desk/commit/83dbfe828f609b7cc6f7d21c5229179c9b8c22bf).

**First version: includes every filter value, including the page number**

![Code0's first version of exportUrl](docs/screenshots/code0-link-first-version.png)

**Corrected: only search, status and severity**

![The corrected exportUrl function](docs/screenshots/code0-link-corrected.png)

**The link in the app**

![Export CSV link beside the filters](docs/screenshots/export-link.png)
