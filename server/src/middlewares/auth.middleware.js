/**
 * PlateShare - JWT Authentication Middleware
 * 
 * DESIGN DECISION:
 * Extracts Bearer token from the standard Authorization header.
 * Verifies cryptographic signature using the secret key.
 * Queries the database to ensure the user still exists and is marked active (is_active = true),
 * preventing revoked or deleted users from using unexpired tokens.
 */

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/api-error');
const authRepository = require('../modules/auth/auth.repository');

const authenticateJwt = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Access denied: Missing or malformed Bearer authorization token');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      throw ApiError.unauthorized('Access denied: Authentication token required');
    }

    // Verify token signature and expiration
    const decoded = jwt.verify(token, env.JWT_SECRET);

    // Verify user status in database
    const user = await authRepository.findById(decoded.id);
    if (!user) {
      throw ApiError.unauthorized('User associated with this token no longer exists');
    }

    if (!user.is_active) {
      throw ApiError.forbidden('Your account is deactivated. Please contact an administrator.');
    }

    // Attach verified user entity to request context
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.full_name,
      phone: user.phone
    };

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = authenticateJwt;
