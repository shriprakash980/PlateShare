/**
 * PlateShare - Operational ApiError Class
 * 
 * DESIGN DECISION:
 * Standard Javascript errors only have `message` and `stack`.
 * Extending Error allows us to attach HTTP status codes (e.g. 400 Bad Request, 401 Unauthorized,
 * 403 Forbidden, 404 Not Found, 409 Conflict) and an optional details array (for validation errors).
 * 
 * We tag operational errors with `isOperational = true`.
 * In production, operational errors are safely reported to users, while unhandled
 * programming bugs (isOperational = false) are logged internally and masked with a generic 500.
 */

class ApiError extends Error {
  constructor(statusCode, message, errors = [], isOperational = true, stack = '') {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = isOperational;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  // Pre-configured static convenience factories
  static badRequest(msg, errors = []) {
    return new ApiError(400, msg, errors);
  }

  static unauthorized(msg = 'Authentication required') {
    return new ApiError(401, msg);
  }

  static forbidden(msg = 'Access denied: insufficient permissions') {
    return new ApiError(403, msg);
  }

  static notFound(msg = 'Resource not found') {
    return new ApiError(404, msg);
  }

  static conflict(msg = 'Resource state conflict') {
    return new ApiError(409, msg);
  }

  static internal(msg = 'Internal server error') {
    return new ApiError(500, msg, [], false);
  }
}

module.exports = ApiError;
