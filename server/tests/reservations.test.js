/**
 * PlateShare - Phase 4 Concurrency-Safe Reservations & State Machine Tests
 * 
 * Verifies:
 * 1. Partial & bulk reservations with 6-digit pickup verification code generation.
 * 2. Privacy Rule 4: Exact address is unlocked ONLY upon creating a reservation.
 * 3. Over-reservation rejection (HTTP 409 Conflict when requesting > available_quantity).
 * 4. Concurrent-reservation race condition: Row locking prevents race conditions and negative inventory.
 * 5. Full state machine: AVAILABLE -> RESERVED -> PICKED_UP -> COMPLETED with automatic Impact Record logging.
 * 6. Background cron worker: No-show release and listing use-by expiration.
 */

const request = require('supertest');
const app = require('../src/app');
const { releaseNoShows, expirePastListings } = require('../src/cron/rescue-worker');
const listingRepository = require('../src/modules/listings/listing.repository');
const reservationRepository = require('../src/modules/reservations/reservation.repository');

describe('Phase 4: Concurrency-Safe Reservations, State Machine & Impact Tests', () => {
  let providerToken = '';
  let consumerToken = '';
  let ngoToken = '';
  let testListingId = '';

  beforeAll(async () => {
    // 1. Log in verified provider (Chef Ananya - Green Bites)
    const provRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'provider@greenbites.com', password: 'PlateShare@123' });
    providerToken = provRes.body.data.token;

    // 2. Log in regular consumer (Pooja Sharma)
    const consRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'consumer@gmail.com', password: 'PlateShare@123' });
    consumerToken = consRes.body.data.token;

    // 3. Log in verified NGO (Feeding Hope Foundation)
    const ngoRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ngo@feedinghope.org', password: 'PlateShare@123' });
    ngoToken = ngoRes.body.data.token;
  });

  beforeEach(async () => {
    // Create a fresh test listing with exactly 10 portions for deterministic tests
    const futureDate = new Date(Date.now() + 4 * 3600 * 1000).toISOString();
    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({
        title: 'Fresh Tomato Rice & Curd Rice Batch',
        description: 'Packed hot in sanitized steel food containers.',
        foodType: 'Cooked Meals',
        dietaryType: 'VEGETARIAN',
        quantity: 10,
        unit: 'portions',
        exactAddress: 'Kitchen Counter 3, 124 100 Feet Road, Indiranagar',
        approximateArea: 'Indiranagar, Bengaluru',
        latitude: 12.9784,
        longitude: 77.6412,
        expiresAt: futureDate,
        pricingMode: 'FREE',
        price: 0
      });
    testListingId = res.body.data.id;
  });

  it('SUCCESS: Consumer can reserve part of the quantity, receives 6-digit code, and unlocks exact address', async () => {
    const res = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        listingId: testListingId,
        quantity: 3
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data).toHaveProperty('pickup_code');
    expect(res.body.data.pickup_code).toMatch(/^\d{6}$/); // Exactly 6 digits
    expect(res.body.data.quantity).toBe(3);
    expect(res.body.data.remaining_available_quantity).toBe(7);

    // Rule 4 Privacy check: Exact address is revealed in the reservation receipt!
    expect(res.body.data.exact_address).toBe('Kitchen Counter 3, 124 100 Feet Road, Indiranagar');
  });

  it('OVER-RESERVATION: System must reject requests exceeding available portions with 409 Conflict', async () => {
    // Listing has 10 portions. Requesting 15 portions must be rejected!
    const res = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        listingId: testListingId,
        quantity: 15
      });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Insufficient portions available/i);
  });

  it('CONCURRENCY RACE: Simultaneous requests cannot over-allocate meals (Zero Negative Stock)', async () => {
    // Current stock is 10 portions.
    // Three concurrent requests each attempt to reserve 4 portions (Total: 12 portions > 10 available).
    // Row-level lock must serialize them: exactly two must succeed (4+4=8 portions),
    // and the third must fail with 409 Conflict. Available quantity must remain non-negative (2).
    const promises = [
      request(app)
        .post('/api/v1/reservations')
        .set('Authorization', `Bearer ${consumerToken}`)
        .send({ listingId: testListingId, quantity: 4 }),
      request(app)
        .post('/api/v1/reservations')
        .set('Authorization', `Bearer ${ngoToken}`)
        .send({ listingId: testListingId, quantity: 4 }),
      request(app)
        .post('/api/v1/reservations')
        .set('Authorization', `Bearer ${consumerToken}`)
        .send({ listingId: testListingId, quantity: 4 })
    ];

    const results = await Promise.all(promises);

    const successful = results.filter((r) => r.statusCode === 201);
    const rejected = results.filter((r) => r.statusCode === 409);

    expect(successful.length).toBe(2);
    expect(rejected.length).toBe(1);

    // Check that remaining inventory is exactly 2 portions (10 - 4 - 4 = 2)
    const checkListing = await request(app).get(`/api/v1/listings/${testListingId}`);
    expect(checkListing.body.data.available_quantity).toBe(2);
    expect(checkListing.body.data.status).toBe('AVAILABLE');
  });

  it('STATE MACHINE: Full lifecycle (AVAILABLE -> RESERVED -> PICKED_UP -> COMPLETED) writes Impact Record', async () => {
    // 1. Reserve remaining meals to fully exhaust stock (transitions to RESERVED)
    const reserveRes = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        listingId: testListingId,
        quantity: 10
      });

    expect(reserveRes.statusCode).toBe(201);
    const pickupCode = reserveRes.body.data.pickup_code;
    const reservationId = reserveRes.body.data.id;
    expect(reserveRes.body.data.listing_status).toBe('RESERVED');

    // 2. Provider confirms pickup using the 6-digit code
    const pickupRes = await request(app)
      .post('/api/v1/reservations/confirm-pickup')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({ pickupCode });

    expect(pickupRes.statusCode).toBe(200);
    expect(pickupRes.body.success).toBe(true);
    expect(pickupRes.body.data.status).toBe('COMPLETED');
    expect(pickupRes.body.data.reservation.status).toBe('COMPLETED');

    // 3. Verify Impact Record was written
    expect(pickupRes.body.data).toHaveProperty('impact');
    const impact = pickupRes.body.data.impact;
    expect(impact.meals_rescued).toBe(10);
    expect(impact.food_weight_kg).toBe(4); // 10 * 0.4 kg
    expect(impact.co2_diverted_kg).toBe(25); // 10 * 2.5 kg CO2e
  });

  it('NO-SHOW RELEASE: Worker releases hold back to AVAILABLE if recipient does not pick up', async () => {
    // 1. Reserve all 10 portions
    const reserveRes = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        listingId: testListingId,
        quantity: 10
      });

    expect(reserveRes.statusCode).toBe(201);
    const reservationId = reserveRes.body.data.id;

    // Verify listing is now fully RESERVED
    const listingBefore = await request(app).get(`/api/v1/listings/${testListingId}`);
    expect(listingBefore.body.data.status).toBe('RESERVED');
    expect(listingBefore.body.data.available_quantity).toBe(0);

    // 2. Simulate hold expiration by running the no-show housekeeper with a simulated future cutoff
    const simulatedFutureTime = new Date(Date.now() + 2 * 3600 * 1000); // 2 hours in future
    const workerResult = await releaseNoShows(simulatedFutureTime);
    expect(workerResult.processedCount).toBeGreaterThanOrEqual(1);

    // 3. Verify the listing reverted to AVAILABLE and stock was restored
    const listingAfter = await request(app).get(`/api/v1/listings/${testListingId}`);
    expect(listingAfter.body.data.status).toBe('AVAILABLE');
    expect(listingAfter.body.data.available_quantity).toBe(10);
  });

  it('EXPIRY: Worker marks past-due listings as EXPIRED', async () => {
    // 1. Create a listing that expires in 1 second
    const imminentExpiry = new Date(Date.now() + 1000).toISOString();
    const createRes = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({
        title: 'Quick Expiry Snack Box',
        foodType: 'Bakery',
        dietaryType: 'VEGETARIAN',
        quantity: 5,
        unit: 'boxes',
        exactAddress: '124 Indiranagar, Bengaluru',
        approximateArea: 'Indiranagar',
        latitude: 12.9784,
        longitude: 77.6412,
        expiresAt: imminentExpiry,
        pricingMode: 'FREE',
        price: 0
      });
    const expiringId = createRes.body.data.id;

    // 2. Run expiry worker with cutoff after expiration
    const simulatedCutoff = new Date(Date.now() + 5000);
    const expireResult = await expirePastListings(simulatedCutoff);
    expect(expireResult.processedCount).toBeGreaterThanOrEqual(1);

    // 3. Verify listing status is now EXPIRED
    const checkRes = await request(app).get(`/api/v1/listings/${expiringId}`);
    expect(checkRes.body.data.status).toBe('EXPIRED');
  });
});
