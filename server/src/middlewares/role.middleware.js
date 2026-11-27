/**
 * PlateShare - Role-Based Access Control (RBAC) Middleware
 * 
 * DESIGN DECISION:
 * Higher-order middleware factory that accepts allowed roles.
 * Example: authorizeRoles('PROVIDER', 'ADMIN')
 * Rejects requests from non-permitted roles with HTTP 403 Forbidden.
 * Separating Authentication (Who are you?) from Authorization (What are you allowed to do?)
 * aligns with defense-in-depth security best practices.
 */

const ApiError = require('../utils/api-error');

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('User identity must be authenticated before checking permissions'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Forbidden: Role '${req.user.role}' is not authorized to access this resource. Required: [${allowedRoles.join(', ')}]`
        )
      );
    }

    next();
  };
};

module.exports = authorizeRoles;
