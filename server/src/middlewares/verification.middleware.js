/**
 * PlateShare - Organization Verification Guard Middleware
 * 
 * DESIGN DECISION:
 * Enforces Rule 7:
 * "Providers and NGOs must be admin-verified before their listings/bulk reservations are active."
 * 
 * Rejects unverified or rejected providers attempting to publish food with HTTP 403 Forbidden.
 * This guarantees public food safety: only legally registered restaurants/businesses with verified
 * FSSAI or municipal licenses can distribute surplus food.
 */

const ApiError = require('../utils/api-error');
const authRepository = require('../modules/auth/auth.repository');

const requireVerifiedProvider = async (req, res, next) => {
  try {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    if (req.user.role === 'ADMIN') {
      return next(); // Admins bypass for testing and moderation
    }

    if (req.user.role !== 'PROVIDER') {
      return next(ApiError.forbidden('Only registered food providers can perform this operation'));
    }

    // Fetch the provider profile
    const profile = await authRepository.getProviderProfile(req.user.id);

    if (!profile) {
      return next(ApiError.forbidden('Provider profile not found. Please complete profile registration.'));
    }

    if (profile.verification_status !== 'VERIFIED') {
      return next(
        ApiError.forbidden(
          `Publication blocked: Your provider organization is currently '${profile.verification_status}'. An administrator must audit and verify your license before you can post surplus food.`
        )
      );
    }

    req.providerProfile = profile;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = requireVerifiedProvider;
