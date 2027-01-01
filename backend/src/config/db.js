const mysql = require('mysql2/promise');
const env = require('./env');

const poolConfig = {
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  timezone: '+07:00',
  dateStrings: true,
};

if (env.db.ssl) {
  poolConfig.ssl = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: env.db.sslRejectUnauthorized,
  };
}

const pool = mysql.createPool(poolConfig);

async function testConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    console.log(`Database connected: ${env.db.host}:${env.db.port}/${env.db.database}`);
  } finally {
    conn.release();
  }
}

module.exports = { pool, testConnection };
