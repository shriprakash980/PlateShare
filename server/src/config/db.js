/**
 * PlateShare - PostgreSQL + PostGIS Database Connection Pool
 * 
 * DESIGN DECISIONS:
 * 1. Connection Pooling (pg.Pool):
 *    Opening a fresh database connection on every HTTP request induces significant latency
 *    (TCP handshake + TLS + backend fork). The pool retains ready-to-use connections.
 * 
 * 2. Helper Method withTransaction(callback):
 *    Critical business operations (e.g. reserving meals with row-level locks) MUST execute
 *    inside an ACID transaction. This wrapper guarantees clean BEGIN, COMMIT, and automatic
 *    ROLLBACK if any error occurs, releasing the client back to the pool safely.
 */

const { Pool, types } = require('pg');
const env = require('./env');
const logger = require('../utils/logger');

// Parse PostgreSQL numeric/decimal types as JavaScript floats instead of strings
types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));

const pool = new Pool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  ssl: env.DB_SSL ? { rejectUnauthorized: false } : false,
  max: 20, // Maximum concurrent connections in pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

pool.on('connect', () => {
  logger.debug('Connected a client to PostgreSQL pool');
});

pool.on('error', (err) => {
  logger.error('Unexpected error on idle PostgreSQL client:', err);
});

/**
 * Executes a simple query using the pool
 */
const query = (text, params) => pool.query(text, params);

/**
 * Higher-order transaction execution helper
 * @param {Function} callback - Function receiving the acquired client: async (client) => { ... }
 */
const withTransaction = async (callback) => {
  let client;
  try {
    client = await pool.connect();
  } catch (connectErr) {
    logger.warn(`PostgreSQL pool unavailable for transaction: ${connectErr.message}. Running in fallback mode.`);
    const fallbackClient = {
      query: async () => { throw new Error('DB_OFFLINE'); }
    };
    return await callback(fallbackClient);
  }

  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

/**
 * Health check helper to verify database connectivity and PostGIS extension
 */
const testConnection = async () => {
  try {
    const res = await pool.query(
      'SELECT NOW() as current_time, PostGIS_Version() as postgis_version;'
    );
    logger.info(
      `Database connection verified. PostGIS Version: ${res.rows[0].postgis_version || 'Enabled'}`
    );
    return true;
  } catch (err) {
    logger.warn(`PostgreSQL connection probe failed: ${err.message}`);
    return false;
  }
};

module.exports = {
  pool,
  query,
  withTransaction,
  testConnection
};
