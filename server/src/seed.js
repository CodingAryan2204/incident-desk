// Adds sample incidents. Refuses to run if the collection already has data.
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { Incident } from './models/incident.model.js';

const HOUR = 60 * 60 * 1000;
const ago = (hours) => new Date(Date.now() - hours * HOUR);

const created = (hours) => ({ type: 'created', message: 'Incident reported', at: ago(hours) });

const samples = [
  {
    title: 'Checkout API returning 502 errors',
    description: 'About one in five checkout requests fails at the load balancer.',
    service: 'checkout-api', severity: 'critical', status: 'investigating', assignee: 'Priya',
    createdAt: ago(2),
    timeline: [
      created(2),
      { type: 'status', message: 'Status changed from open to investigating', at: ago(1.8) },
      { type: 'note', message: 'Two of six pods are failing readiness checks after the last deploy.', at: ago(1.5) },
    ],
  },
  {
    title: 'Nightly database backup did not run',
    description: 'No backup file was written for last night.',
    service: 'postgres-main', severity: 'high', status: 'open', assignee: '',
    createdAt: ago(6), timeline: [created(6)],
  },
  {
    title: 'Dashboard charts load slowly',
    description: 'The metrics page takes over eight seconds to load.',
    service: 'admin-dashboard', severity: 'low', status: 'open', assignee: 'Rahul',
    createdAt: ago(20), timeline: [created(20)],
  },
  {
    title: 'TLS certificate expired on staging',
    description: 'Browsers show a security warning on the staging site.',
    service: 'staging-gateway', severity: 'medium', status: 'resolved', assignee: 'Priya',
    createdAt: ago(50), resolvedAt: ago(47),
    timeline: [
      created(50),
      { type: 'status', message: 'Status changed from open to resolved: Renewed the certificate and enabled auto-renewal.', at: ago(47) },
    ],
  },
];

try {
  await connectDatabase(env.mongoUri);
  if (await Incident.countDocuments()) {
    console.log('Incidents already exist, so nothing was added.');
  } else {
    await Incident.insertMany(samples);
    console.log(`Added ${samples.length} sample incidents.`);
  }
} catch (error) {
  console.error(`Seeding failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
