import app from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';

try {
  await connectDatabase(env.mongoUri);
  app.listen(env.port, (error) => {
    if (error) {
      console.error(`Could not listen on port ${env.port}: ${error.message}`);
      process.exit(1);
    }
    console.log(`API listening on http://localhost:${env.port}`);
  });
} catch (error) {
  console.error(`Could not connect to MongoDB: ${error.message}`);
  process.exit(1);
}
