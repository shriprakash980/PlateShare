/**
 * PlateShare - HTTP Server Entry Point & Process Lifecycle
 * 
 * DESIGN DECISION:
 * Implements Graceful Shutdown.
 * When the operating system signals SIGTERM (e.g. Docker container stop) or SIGINT (Ctrl+C),
 * we must NOT kill the process abruptly. Doing so terminates active transactions mid-flight.
 * Graceful shutdown stops accepting new HTTP connections, allows in-flight requests to complete,
 * closes the PostgreSQL pool cleanly, and exits with code 0.
 */

const app = require('./app');
const env = require('./config/env');
const { pool, testConnection } = require('./config/db');
const { initRescueCronJobs } = require('./cron/rescue-worker');
const logger = require('./utils/logger');

let cronTask;

const server = app.listen(env.PORT, async () => {
  logger.info(`=======================================================`);
  logger.info(`🚀 PlateShare API Server running on port ${env.PORT}`);
  logger.info(`📡 Environment: ${env.NODE_ENV}`);
  logger.info(`🌐 Gateway URL: http://localhost:${env.PORT}`);
  logger.info(`=======================================================`);

  // Verify database connectivity on boot
  await testConnection();

  // Start background rescue housekeeper (no-shows & expiration monitor)
  cronTask = initRescueCronJobs();
});

// Graceful shutdown handler
const shutdown = (signal) => {
  logger.warn(`Received ${signal}. Initiating graceful shutdown...`);

  if (cronTask) {
    cronTask.stop();
    logger.info('Rescue Worker cron scheduler stopped.');
  }

  server.close(async () => {
    logger.info('HTTP server closed. In-flight requests finished.');
    try {
      await pool.end();
      logger.info('PostgreSQL connection pool drained and closed.');
      process.exit(0);
    } catch (err) {
      logger.error('Error closing database pool during shutdown:', err);
      process.exit(1);
    }
  });

  // Force close after 10 seconds if hanging
  setTimeout(() => {
    logger.error('Graceful shutdown timed out. Forcefully terminating process.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception thrown:', err);
  process.exit(1);
});
