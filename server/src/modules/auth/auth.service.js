/**
 * PlateShare - Authentication Business Logic Service
 * 
 * DESIGN DECISIONS:
 * 1. Password Hashing (Bcrypt with salt rounds = 10):
 *    Protects credentials using an adaptive key derivation function.
 * 2. Stateless JWT:
 *    Signed token containing user ID and Role. Eliminates distributed session store complexity.
 * 3. Atomic Multi-Table Registration:
 *    When registering as PROVIDER or NGO, creating the user and their spatial organization
 *    profile occurs inside a single database transaction. If PostGIS fails to parse
 *    coordinates, the user record is rolled back, preventing orphaned records.
 */

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const authRepository = require('./auth.repository');
const { withTransaction } = require('../../config/db');
const ApiError = require('../../utils/api-error');
const env = require('../../config/env');

class AuthService {
  generateToken(user) {
    return jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role
      },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN }
    );
  }

  async register(data) {
    // 1. Check if user already exists
    const existing = await authRepository.findByEmail(data.email);
    if (existing) {
      throw ApiError.conflict('An account with this email address already exists');
    }

    // 2. Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(data.password, saltRounds);

    // 3. Atomically create User and Organization Profile (if applicable)
    const result = await withTransaction(async (client) => {
      const user = await authRepository.createUser(client, {
        email: data.email,
        passwordHash,
        role: data.role,
        fullName: data.fullName,
        phone: data.phone
      });

      let profile = null;

      if (data.role === 'PROVIDER') {
        profile = await authRepository.createProviderProfile(client, {
          userId: user.id,
          organizationName: data.organizationName,
          organizationType: data.organizationType,
          fssaiOrLicenseNumber: data.fssaiOrLicenseNumber,
          addressText: data.addressText,
          approximateArea: data.approximateArea,
          latitude: data.latitude,
          longitude: data.longitude
        });
      } else if (data.role === 'NGO') {
        profile = await authRepository.createNgoProfile(client, {
          userId: user.id,
          organizationName: data.organizationName,
          registrationNumber: data.registrationNumber,
          contactPerson: data.contactPerson,
          addressText: data.addressText,
          approximateArea: data.approximateArea,
          latitude: data.latitude,
          longitude: data.longitude,
          capacityPerRescue: data.capacityPerRescue
        });
      }

      return { user, profile };
    });

    // 4. Generate JWT token
    const token = this.generateToken(result.user);

    return {
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.full_name,
        role: result.user.role,
        phone: result.user.phone
      },
      profile: result.profile,
      token
    };
  }

  async login({ email, password }) {
    // 1. Fetch user by email
    const user = await authRepository.findByEmail(email);
    if (!user) {
      throw ApiError.unauthorized('Invalid email or password credentials');
    }

    if (!user.is_active) {
      throw ApiError.forbidden('Your account has been deactivated. Please contact support.');
    }

    // 2. Compare bcrypt hash
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      throw ApiError.unauthorized('Invalid email or password credentials');
    }

    // 3. Load associated profile
    let profile = null;
    if (user.role === 'PROVIDER') {
      profile = await authRepository.getProviderProfile(user.id);
    } else if (user.role === 'NGO') {
      profile = await authRepository.getNgoProfile(user.id);
    }

    // 4. Issue JWT
    const token = this.generateToken(user);

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        phone: user.phone
      },
      profile,
      token
    };
  }

  async getProfile(userId) {
    const user = await authRepository.findById(userId);
    if (!user) {
      throw ApiError.notFound('User profile not found');
    }

    let profile = null;
    if (user.role === 'PROVIDER') {
      profile = await authRepository.getProviderProfile(user.id);
    } else if (user.role === 'NGO') {
      profile = await authRepository.getNgoProfile(user.id);
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        phone: user.phone,
        createdAt: user.created_at
      },
      profile
    };
  }
}

module.exports = new AuthService();
