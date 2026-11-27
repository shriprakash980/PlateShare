/**
 * PlateShare - Automated Database Migration Runner
 * 
 * DESIGN DECISION:
 * In enterprise and academic projects, database state must be reproducible across
 * development machines, CI/CD pipelines, and examiners' testing environments.
 * This runner executes raw SQL migrations in alphabetical order, tracking executed
 * scripts in a `schema_migrations` table to guarantee idempotency.
 */

const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');
const logger = require('../utils/logger');

const runMigrations = async () => {
  const client = await pool.connect();
  try {
    logger.info('Starting database migration process...');

    // 1. Ensure migrations tracking table exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);

    // 2. Read all .sql files in migrations directory
    const migrationsDir = path.join(__dirname, 'migrations');
    if (!fs.existsSync(migrationsDir)) {
      logger.warn(`Migrations directory not found at ${migrationsDir}`);
      return;
    }

    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    // 3. Query already executed migrations
    const { rows: executedRows } = await client.query(
      'SELECT filename FROM schema_migrations;'
    );
    const executedFiles = new Set(executedRows.map((r) => r.filename));

    // 4. Execute pending migrations inside transactions
    for (const file of files) {
      if (executedFiles.has(file)) {
        logger.debug(`Skipping already executed migration: ${file}`);
        continue;
      }

      logger.info(`Applying migration: ${file}`);
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf8');

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1);',
          [file]
        );
        await client.query('COMMIT');
        logger.info(`Successfully applied migration: ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        logger.error(`Failed to apply migration ${file}:`, err);
        throw err;
      }
    }

    logger.info('All migrations are up to date.');
  } finally {
    client.release();
  }
};

if (require.main === module) {
  runMigrations()
    .then(() => {
      logger.info('Migration runner completed.');
      process.exit(0);
    })
    .catch((err) => {
      logger.error('Migration runner failed:', err);
      process.exit(1);
    });
}

module.exports = runMigrations;
