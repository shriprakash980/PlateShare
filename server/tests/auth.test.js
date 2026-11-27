/**
 * PlateShare - Phase 2 Authentication & RBAC Unit/Integration Tests
 * 
 * Verifies:
 * 1. Strict input validation (invalid email, weak password, missing fields).
 * 2. Role-specific registration requirements (Provider/NGO mandatory organization fields).
 * 3. Atomic registration of Consumer, Provider, and NGO profiles.
 * 4. Conflict detection: Duplicate email registration blocked with 409 Conflict.
 * 5. Credential verification: Correct vs invalid password/email handling.
 * 6. JWT token security & Session verification via GET /api/v1/auth/me.
 */

const request = require('supertest');
const app = require('../src/app');

describe('Authentication & RBAC Middleware Tests', () => {
  const timestamp = Date.now();
  const testConsumerEmail = `new_consumer_${timestamp}@test.com`;
  const testProviderEmail = `new_provider_${timestamp}@test.com`;
  const testNgoEmail = `new_ngo_${timestamp}@test.com`;

  // =========================================================================
  // 1. Validation Failures
  // =========================================================================
  describe('Input Validation & Constraints', () => {
    it('POST /api/v1/auth/register should fail with 400 when body is invalid', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: 'invalid-email',
          password: '123' // too short, no letters
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Validation failed');
      expect(Array.isArray(res.body.errors)).toBe(true);
    });

    it('POST /api/v1/auth/register should reject PROVIDER registration missing organization details', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: `incomplete_prov_${timestamp}@test.com`,
          password: 'Password123!',
          fullName: 'Chef Test',
          role: 'PROVIDER'
          // Missing organizationName, addressText, latitude, longitude
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Validation failed');
    });

    it('POST /api/v1/auth/register should reject NGO registration missing registration number', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: `incomplete_ngo_${timestamp}@test.com`,
          password: 'Password123!',
          fullName: 'NGO Coordinator',
          role: 'NGO',
          organizationName: 'Help Food NGO',
          addressText: 'MG Road, Bengaluru',
          approximateArea: 'MG Road',
          latitude: 12.9716,
          longitude: 77.5946
          // Missing registrationNumber
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('POST /api/v1/auth/login should fail with 400 when email or password is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({});

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // =========================================================================
  // 2. Successful Registration Workflows
  // =========================================================================
  describe('User Registration Lifecycle', () => {
    it('SUCCESS: Should register a new CONSUMER and return JWT token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: testConsumerEmail,
          password: 'SafePassword123!',
          fullName: 'Ananya Sharma',
          phone: '+919876543299',
          role: 'CONSUMER'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.user.email).toBe(testConsumerEmail);
      expect(res.body.data.user.role).toBe('CONSUMER');
      expect(res.body.data.profile).toBeNull();
    });

    it('SUCCESS: Should register a new PROVIDER with pending verification', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: testProviderEmail,
          password: 'SafePassword123!',
          fullName: 'Rohit Verma',
          phone: '+919876543298',
          role: 'PROVIDER',
          organizationName: 'Spice Garden Caterers',
          organizationType: 'Caterer',
          fssaiOrLicenseNumber: 'FSSAI-554433221100',
          addressText: '100 Ring Road, BTM Layout',
          approximateArea: 'BTM Layout, Bengaluru',
          latitude: 12.9165,
          longitude: 77.6101
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.user.role).toBe('PROVIDER');
      expect(res.body.data.profile.organization_name).toBe('Spice Garden Caterers');
      expect(res.body.data.profile.verification_status).toBe('PENDING');
    });

    it('SUCCESS: Should register a new NGO with rescue capacity', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: testNgoEmail,
          password: 'SafePassword123!',
          fullName: 'Priya Nair',
          phone: '+919876543297',
          role: 'NGO',
          organizationName: 'Annapurna Relief Trust',
          registrationNumber: 'NGO-KA-2023-9988',
          contactPerson: 'Priya Nair',
          capacityPerRescue: 200,
          addressText: '4th Cross, Malleshwaram',
          approximateArea: 'Malleshwaram, Bengaluru',
          latitude: 13.0031,
          longitude: 77.5643
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('NGO');
      expect(res.body.data.profile.organization_name).toBe('Annapurna Relief Trust');
      expect(res.body.data.profile.verification_status).toBe('PENDING');
    });

    it('CONFLICT: Should reject duplicate email registration with 409 Conflict', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: testConsumerEmail, // duplicate!
          password: 'DifferentPassword123!',
          fullName: 'Duplicate User',
          role: 'CONSUMER'
        });

      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already exists');
    });
  });

  // =========================================================================
  // 3. Login & Credential Verification
  // =========================================================================
  describe('Login & Credential Verification', () => {
    it('Should reject login with non-existent email (401 Unauthorized)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'ghost_user_9999@doesnotexist.com',
          password: 'SomePassword123!'
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid email or password');
    });

    it('Should reject login with incorrect password (401 Unauthorized)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'consumer@gmail.com',
          password: 'CompletelyWrongPassword123!'
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid email or password');
    });

    it('SUCCESS: Should authenticate consumer and return user identity', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'consumer@gmail.com',
          password: 'PlateShare@123'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.user.role).toBe('CONSUMER');
      expect(res.body.data.user.email).toBe('consumer@gmail.com');
    });

    it('SUCCESS: Should authenticate provider and return associated organization profile', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'provider@greenbites.com',
          password: 'PlateShare@123'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('PROVIDER');
      expect(res.body.data.profile.organization_name).toBe('Green Bites Restaurant');
    });

    it('SUCCESS: Should authenticate admin user with full governance credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'admin@plateshare.org',
          password: 'PlateShare@123'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('ADMIN');
    });
  });

  // =========================================================================
  // 4. Session & JWT Security Verification
  // =========================================================================
  describe('Session Token & Profile Inspection (/api/v1/auth/me)', () => {
    it('GET /api/v1/auth/me should return 401 Unauthorized when no token is provided', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Missing or malformed Bearer authorization token');
    });

    it('GET /api/v1/auth/me should return 401 when an invalid JWT is provided', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer invalid.token.signature');

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('GET /api/v1/auth/me should return verified identity for an authenticated session', async () => {
      // First login to obtain legitimate token
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'consumer@gmail.com',
          password: 'PlateShare@123'
        });
      const validToken = loginRes.body.data.token;

      // Call /auth/me with Bearer token
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('consumer@gmail.com');
      expect(res.body.data.user.role).toBe('CONSUMER');
    });
  });
});

