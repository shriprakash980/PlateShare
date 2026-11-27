/**
 * PlateShare - Structured Logging Utility
 * 
 * DESIGN DECISION:
 * Direct console.log lacks severity levels and timestamps. This structured logger
 * formats log events consistently, providing timestamps and severity tags (INFO, WARN, ERROR)
 * which are critical for debugging and production log aggregation (e.g. ELK or Datadog).
 */

const colors = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bright: '\x1b[1m',
  blue: '\x1b[34m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

const formatTimestamp = () => new Date().toISOString();

const logger = {
  info: (msg, meta = '') => {
    console.log(
      `${colors.dim}[${formatTimestamp()}]${colors.reset} ${colors.green}[INFO]${colors.reset} ${msg}`,
      meta ? JSON.stringify(meta, null, 2) : ''
    );
  },
  warn: (msg, meta = '') => {
    console.warn(
      `${colors.dim}[${formatTimestamp()}]${colors.reset} ${colors.yellow}[WARN]${colors.reset} ${msg}`,
      meta ? JSON.stringify(meta, null, 2) : ''
    );
  },
  error: (msg, meta = '') => {
    console.error(
      `${colors.dim}[${formatTimestamp()}]${colors.reset} ${colors.red}[ERROR]${colors.reset} ${msg}`,
      meta ? (meta instanceof Error ? meta.stack : JSON.stringify(meta, null, 2)) : ''
    );
  },
  debug: (msg, meta = '') => {
    if (process.env.NODE_ENV !== 'production') {
      console.log(
        `${colors.dim}[${formatTimestamp()}]${colors.reset} ${colors.cyan}[DEBUG]${colors.reset} ${msg}`,
        meta ? JSON.stringify(meta, null, 2) : ''
      );
    }
  }
};

module.exports = logger;
