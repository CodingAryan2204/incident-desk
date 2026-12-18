import { useCallback, useEffect, useState } from 'react';
import * as api from './api/incidents.js';
import Filters from './components/Filters.jsx';
import IncidentDetail from './components/IncidentDetail.jsx';
import IncidentForm from './components/IncidentForm.jsx';
import IncidentList from './components/IncidentList.jsx';
import StatsBar from './components/StatsBar.jsx';

export default function App() {
  const [filters, setFilters] = useState({ search: '', status: '', severity: '', page: 1 });
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [reporting, setReporting] = useState(false);
  const [version, setVersion] = useState(0); // increase to reload the list and stats

  useEffect(() => {
    // Cancels the older request when filters change, so a slow reply cannot overwrite a newer one.
    const controller = new AbortController();
    Promise.all([api.listIncidents(filters, controller.signal), api.getStats(controller.signal)])
      .then(([list, totals]) => {
        setError('');
        setStats(totals);
        // Deleting the last item on a page can leave us past the end.
        if (list.page > list.pages) setFilters((current) => ({ ...current, page: list.pages }));
        else setResult(list);
      })
      .catch((caught) => caught.name !== 'AbortError' && setError(caught.message));
    return () => controller.abort();
  }, [filters, version]);

  const reload = () => setVersion((current) => current + 1);
  const changeFilters = useCallback((changes) => setFilters((current) => ({ ...current, page: 1, ...changes })), []);

  function select(id) {
    setReporting(false);
    setSelectedId(id);
  }

  async function handleCreate(values) {
    const incident = await api.createIncident(values);
    select(incident._id);
    reload();
  }

  return (
    <div className="app">
      <header>
        <div>
          <h1>Incident Desk</h1>
          <p>Log outages, track the fix, and keep a record of what happened.</p>
        </div>
        <button type="button" className="primary" onClick={() => setReporting(true)}>Report incident</button>
      </header>

      <StatsBar stats={stats} />
      {error && (
        <p className="alert" role="alert">
          {error} <button type="button" onClick={reload}>Try again</button>
        </p>
      )}

      <main>
        <section aria-label="Incidents">
          <Filters filters={filters} onChange={changeFilters} />
          {(result || !error) && (
            <IncidentList
              result={result}
              selectedId={reporting ? null : selectedId}
              onSelect={select}
              onPageChange={(page) => changeFilters({ page })}
            />
          )}
        </section>

        {reporting && <IncidentForm onSubmit={handleCreate} onCancel={() => setReporting(false)} />}
        {!reporting && selectedId && (
          <IncidentDetail
            key={selectedId}
            id={selectedId}
            onChanged={reload}
            onDeleted={() => {
              setSelectedId(null);
              reload();
            }}
          />
        )}
        {!reporting && !selectedId && <p className="panel empty">Select an incident to see its timeline.</p>}
      </main>
    </div>
  );
}
