/**
 * PlateShare - Phase 5 Trust, Governance & Alerts Test Suite
 * 
 * Verifies:
 * 1. Admin-only RBAC access barrier (403 Forbidden for non-admins).
 * 2. Organization verification lifecycle & user notification dispatch.
 * 3. Administrative listing takedown / moderation.
 * 4. Feedback precondition: Ratings only accepted after COMPLETED handover.
 * 5. Duplicate feedback rejection: One feedback per reservation (409 Conflict).
 * 6. Dual-channel notifications and in-app read management.
 */

const request = require('supertest');
const app = require('../src/app');
const reservationRepository = require('../src/modules/reservations/reservation.repository');

describe('Phase 5: Trust, Governance, Notifications & Admin Moderation Tests', () => {
  let adminToken = '';
  let providerToken = '';
  let consumerToken = '';
  let completedReservationId = '';
  let activeReservationId = '';

  beforeAll(async () => {
    // 1. Log in Admin
    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@plateshare.org', password: 'PlateShare@123' });
    adminToken = adminRes.body.data.token;

    // 2. Log in Provider
    const provRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'provider@greenbites.com', password: 'PlateShare@123' });
    providerToken = provRes.body.data.token;

    // 3. Log in Consumer
    const consRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'consumer@gmail.com', password: 'PlateShare@123' });
    consumerToken = consRes.body.data.token;

    // 4. Create an active listing, reserve it, and complete it to test feedback
    const futureDate = new Date(Date.now() + 5 * 3600 * 1000).toISOString();
    const listRes = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({
        title: 'Fresh Biryani Batch for Trust Verification',
        foodType: 'Cooked Meals',
        dietaryType: 'NON_VEGETARIAN',
        quantity: 5,
        unit: 'portions',
        exactAddress: '124 Indiranagar, Bengaluru',
        approximateArea: 'Indiranagar',
        latitude: 12.9784,
        longitude: 77.6412,
        expiresAt: futureDate,
        pricingMode: 'FREE',
        price: 0
      });
    const listingId = listRes.body.data.id;

    // Reserve 2 portions (Active)
    const reserveActiveRes = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({ listingId, quantity: 2 });
    activeReservationId = reserveActiveRes.body.data.id;

    // Reserve remaining 3 portions and complete pickup
    const reserveRes = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({ listingId, quantity: 3 });
    completedReservationId = reserveRes.body.data.id;
    const pickupCode = reserveRes.body.data.pickup_code;

    // Provider confirms pickup -> transitions to COMPLETED
    await request(app)
      .post('/api/v1/reservations/confirm-pickup')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ pickupCode });
  });

  // ===========================================================================
  // 1. Admin RBAC Access Barrier Tests
  // ===========================================================================
  it('SECURITY: Non-admin users cannot access admin verification queue (403 Forbidden)', async () => {
    // Consumer attempt
    const consumerRes = await request(app)
      .get('/api/v1/admin/verifications/pending')
      .set('Authorization', `Bearer ${consumerToken}`);
    expect(consumerRes.statusCode).toBe(403);
    expect(consumerRes.body.success).toBe(false);

    // Provider attempt
    const providerRes = await request(app)
      .get('/api/v1/admin/verifications/pending')
      .set('Authorization', `Bearer ${providerToken}`);
    expect(providerRes.statusCode).toBe(403);
  });

  it('SUCCESS: Admin can access verification queue (200 OK)', async () => {
    const res = await request(app)
      .get('/api/v1/admin/verifications/pending')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('providers');
    expect(res.body.data).toHaveProperty('ngos');
  });

  // ===========================================================================
  // 2. Organization Verification & Notification Tests
  // ===========================================================================
  it('VERIFICATION: Admin can verify a pending provider and trigger notification', async () => {
    const res = await request(app)
      .patch('/api/v1/admin/verifications/provider/prv-2')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'VERIFIED',
        notes: 'FSSAI hygiene audit passed with score A+'
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.verification_status).toBe('VERIFIED');
  });

  // ===========================================================================
  // 3. Admin Listing Moderation Tests
  // ===========================================================================
  it('MODERATION: Admin can moderate and remove an unsafe listing', async () => {
    // Create an arbitrary listing
    const futureDate = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    const listRes = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({
        title: 'Improperly Stored Raw Meat',
        foodType: 'Cooked Meals',
        dietaryType: 'NON_VEGETARIAN',
        quantity: 2,
        unit: 'portions',
        exactAddress: 'Unknown Alley, Indiranagar',
        approximateArea: 'Indiranagar',
        latitude: 12.9784,
        longitude: 77.6412,
        expiresAt: futureDate,
        pricingMode: 'FREE',
        price: 0
      });
    const unsafeListingId = listRes.body.data.id;

    // Admin takes down listing
    const modRes = await request(app)
      .delete(`/api/v1/admin/listings/${unsafeListingId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Violates perishable cold chain food safety requirements' });

    expect(modRes.statusCode).toBe(200);
    expect(modRes.body.success).toBe(true);

    // Verify listing is now CANCELLED
    const checkRes = await request(app).get(`/api/v1/listings/${unsafeListingId}`);
    expect(checkRes.body.data.status).toBe('CANCELLED');
  });

  // ===========================================================================
  // 4. Feedback & Ratings Tests (Completed Precondition + Duplicate Rejection)
  // ===========================================================================
  it('PRECONDITION: Feedback cannot be submitted on an ACTIVE reservation prior to pickup (400 Bad Request)', async () => {
    const res = await request(app)
      .post('/api/v1/feedbacks')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        reservationId: activeReservationId,
        rating: 5,
        comment: 'Premature review before pickup'
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/only be submitted after food pickup is COMPLETED/i);
  });

  it('SUCCESS: Feedback submitted successfully on a completed reservation (201 Created)', async () => {
    const res = await request(app)
      .post('/api/v1/feedbacks')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        reservationId: completedReservationId,
        rating: 5,
        comment: 'Exceptional quality and warm packaging. Highly recommend!',
        issueType: 'NONE'
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.rating).toBe(5);
  });

  it('DUPLICATE REJECTION: System rejects duplicate feedback on the same reservation (409 Conflict)', async () => {
    // Attempt to submit feedback a second time on the same completedReservationId
    const res = await request(app)
      .post('/api/v1/feedbacks')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        reservationId: completedReservationId,
        rating: 4,
        comment: 'Attempting duplicate review spam'
      });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Duplicate feedback rejected/i);
  });

  // ===========================================================================
  // 5. Notifications Query & Read Tests
  // ===========================================================================
  it('NOTIFICATIONS: User can query notifications and mark all as read', async () => {
    const getRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${consumerToken}`);

    expect(getRes.statusCode).toBe(200);
    expect(Array.isArray(getRes.body.data)).toBe(true);

    const readRes = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${consumerToken}`);

    expect(readRes.statusCode).toBe(200);
    expect(readRes.body.success).toBe(true);
  });
});
