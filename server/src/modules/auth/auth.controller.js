/**
 * PlateShare - Authentication Controller
 * 
 * DESIGN DECISION:
 * Controllers are kept lean: they delegate business processing to AuthService
 * and wrap outputs into standard ApiResponse envelopes with proper HTTP status codes:
 * 201 Created for registration, 200 OK for login and profile requests.
 */

const authService = require('./auth.service');
const ApiResponse = require('../../utils/api-response');

class AuthController {
  async register(req, res, next) {
    try {
      const data = await authService.register(req.body);
      return ApiResponse.created(res, data, 'User registered successfully');
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const data = await authService.login(req.body);
      return ApiResponse.success(res, data, 'Login successful');
    } catch (error) {
      next(error);
    }
  }

  async logout(req, res, next) {
    try {
      // In stateless JWT architectures, the client discards the token.
      // If server-side token invalidation is needed in production, a Redis blacklist is used.
      return ApiResponse.success(res, null, 'Logged out successfully');
    } catch (error) {
      next(error);
    }
  }

  async getMe(req, res, next) {
    try {
      const data = await authService.getProfile(req.user.id);
      return ApiResponse.success(res, data, 'Current authenticated user profile');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
