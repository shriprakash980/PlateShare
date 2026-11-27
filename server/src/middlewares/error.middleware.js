/**
 * PlateShare - Centralized Error Handling Middleware
 * 
 * DESIGN DECISION:
 * Centralizing error handling decouples business controllers from error serialization.
 * It intercepts:
 * 1. Zod validation errors -> Formats them into clear field-by-field messages (400)
 * 2. Custom ApiError instances -> Preserves intended status codes
 * 3. PostgreSQL constraint errors (unique violation, FK violation, invalid UUID)
 * 4. JWT invalid/expired tokens -> 401 Unauthorized
 * 5. Unexpected errors -> Logs full stack trace and returns a safe, sanitized 500 error in production.
 */

const { ZodError } = require('zod');
const ApiError = require('../utils/api-error');
const logger = require('../utils/logger');
const env = require('../config/env');

const errorHandler = (err, req, res, next) => {
  let error = err;

  // 1. Convert Zod validation errors into operational ApiError
  if (err instanceof ZodError) {
    const formattedErrors = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message
    }));
    error = new ApiError(400, 'Validation failed: Invalid request payload', formattedErrors);
  }

  // 2. Handle PostgreSQL specific error codes
  if (err.code) {
    switch (err.code) {
      case '23505': // Unique violation (e.g., duplicate email)
        error = new ApiError(409, 'Duplicate resource entry: A record with this value already exists.');
        break;
      case '23503': // Foreign key violation
        error = new ApiError(400, 'Referenced resource does not exist.');
        break;
      case '22P02': // Invalid data representation (e.g., malformed UUID)
        error = new ApiError(400, 'Invalid parameter syntax or ID format.');
        break;
      case 'XX000': // PostGIS geometry error
        error = new ApiError(400, 'Invalid geospatial coordinates or geometry format.');
        break;
      default:
        break;
    }
  }

  // 3. Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = new ApiError(401, 'Invalid authentication token.');
  } else if (err.name === 'TokenExpiredError') {
    error = new ApiError(401, 'Authentication token has expired. Please log in again.');
  }

  // 4. Default fallback to 500 Internal Server Error if not an ApiError
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || 500;
    const message = error.message || 'An unexpected internal server error occurred.';
    error = new ApiError(statusCode, message, [], false, err.stack);
  }

  // Log error with appropriate severity
  if (error.statusCode >= 500) {
    logger.error(`[Unhandled Error] ${req.method} ${req.originalUrl}:`, error);
  } else {
    logger.warn(`[Client Error ${error.statusCode}] ${req.method} ${req.originalUrl}: ${error.message}`);
  }

  // Construct JSON response
  const response = {
    success: false,
    statusCode: error.statusCode,
    message: error.message,
    errors: error.errors || [],
    timestamp: new Date().toISOString(),
    ...(env.NODE_ENV === 'development' && { stack: error.stack })
  };

  return res.status(error.statusCode).json(response);
};

module.exports = errorHandler;
