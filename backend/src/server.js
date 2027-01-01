const env = require('./config/env');
const { testConnection } = require('./config/db');
const app = require('./app');

async function start() {
  try {
    await testConnection();
  } catch (err) {
    console.warn('Warning: Database not yet reachable:', err.message);
    console.warn('Make sure MySQL/TiDB is running and .env is configured.');
  }

  app.listen(env.port, () => {
    console.log(`Hotel Management API running on http://localhost:${env.port}`);
  });
}

start();
