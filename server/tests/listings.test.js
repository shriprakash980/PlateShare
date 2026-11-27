/**
 * PlateShare - Phase 2 Food Listings & Ownership Tests
 * 
 * Verifies:
 * 1. Zod validation rules (past use-by rejection, discounted price requirement)
 * 2. Unverified provider publication blocking (Rule 7)
 * 3. Ownership / Multi-tenant protection (Provider A cannot edit Provider B's listing)
 * 4. State machine invariant (Edit/Withdraw allowed only while AVAILABLE)
 */

const request = require('supertest');
const app = require('../src/app');

describe('Phase 2: Food Listings CRUD, Validation & Ownership Tests', () => {
  let verifiedProviderToken = '';
  let unverifiedProviderToken = '';
  let consumerToken = '';
  let createdListingId = '';

  beforeAll(async () => {
    // 1. Log in verified provider (Chef Ananya - Green Bites)
    const provRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'provider@greenbites.com', password: 'PlateShare@123' });
    verifiedProviderToken = provRes.body.data.token;

    // 2. Log in unverified provider (Vikram - Fresh Crust)
    const unverifiedRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'pending@freshcrust.com', password: 'PlateShare@123' });
    unverifiedProviderToken = unverifiedRes.body.data.token;

    // 3. Log in regular consumer (Pooja)
    const consRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'consumer@gmail.com', password: 'PlateShare@123' });
    consumerToken = consRes.body.data.token;
  });

  it('RULE 1: Should reject creating a listing with an expiration time in the past', async () => {
    const pastDate = new Date(Date.now() - 3600 * 1000).toISOString(); // 1 hour ago
    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${verifiedProviderToken}`)
      .send({
        title: 'Expired Samosas',
        foodType: 'Cooked Meals',
        dietaryType: 'VEGETARIAN',
        quantity: 10,
        unit: 'portions',
        exactAddress: '124 Indiranagar, Bengaluru',
        approximateArea: 'Indiranagar',
        latitude: 12.9716,
        longitude: 77.5946,
        expiresAt: pastDate,
        pricingMode: 'FREE',
        price: 0
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Validation failed');
  });

  it('RULE 2: Should reject a DISCOUNTED listing if price is 0 or negative', async () => {
    const futureDate = new Date(Date.now() + 5 * 3600 * 1000).toISOString();
    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${verifiedProviderToken}`)
      .send({
        title: 'Discounted Biryani',
        foodType: 'Cooked Meals',
        quantity: 5,
        unit: 'portions',
        exactAddress: '124 Indiranagar, Bengaluru',
        approximateArea: 'Indiranagar',
        latitude: 12.9716,
        longitude: 77.5946,
        expiresAt: futureDate,
        pricingMode: 'DISCOUNTED',
        price: 0 // Invalid!
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors[0].message).toContain('A discounted listing requires a price greater than 0');
  });

  it('RULE 7: Should reject an unverified provider from publishing a listing (403 Forbidden)', async () => {
    const futureDate = new Date(Date.now() + 4 * 3600 * 1000).toISOString();
    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${unverifiedProviderToken}`)
      .send({
        title: 'Croissants',
        foodType: 'Bakery',
        quantity: 10,
        exactAddress: '88 Koramangala',
        approximateArea: 'Koramangala',
        latitude: 12.9352,
        longitude: 77.6245,
        expiresAt: futureDate,
        pricingMode: 'FREE',
        price: 0
      });

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Publication blocked');
  });

  it('RBAC: Should reject a CONSUMER from publishing food listings (403 Forbidden)', async () => {
    const futureDate = new Date(Date.now() + 4 * 3600 * 1000).toISOString();
    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        title: 'Homemade Curry',
        foodType: 'Cooked Meals',
        quantity: 2,
        exactAddress: 'Domlur',
        approximateArea: 'Domlur',
        latitude: 12.96,
        longitude: 77.63,
        expiresAt: futureDate
      });

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Role \'CONSUMER\' is not authorized');
  });

  it('SUCCESS: Verified provider should successfully create a surplus listing (201 Created)', async () => {
    const futureDate = new Date(Date.now() + 6 * 3600 * 1000).toISOString();
    const res = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${verifiedProviderToken}`)
      .send({
        title: 'Fresh Dal Tadka & Jeera Rice',
        description: 'Fresh lunch batch untouched and hot in thermal containers.',
        foodType: 'Cooked Meals',
        dietaryType: 'VEGETARIAN',
        quantity: 20,
        unit: 'portions',
        exactAddress: 'Kitchen Counter, 124 Indiranagar',
        approximateArea: 'Indiranagar, Bengaluru',
        latitude: 12.9784,
        longitude: 77.6412,
        expiresAt: futureDate,
        pricingMode: 'FREE',
        price: 0
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.status).toBe('AVAILABLE');
    createdListingId = res.body.data.id;
  });

  it('OWNERSHIP: A different user cannot edit another provider\'s listing (403 Forbidden)', async () => {
    // Unverified provider attempts to edit verified provider's created listing
    const res = await request(app)
      .patch(`/api/v1/listings/${createdListingId}`)
      .set('Authorization', `Bearer ${unverifiedProviderToken}`)
      .send({
        title: 'Malicious Hijack Attempt'
      });

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Access denied');
  });

  it('STATE MACHINE: Successfully withdraw an AVAILABLE listing (marked CANCELLED)', async () => {
    const res = await request(app)
      .patch(`/api/v1/listings/${createdListingId}/withdraw`)
      .set('Authorization', `Bearer ${verifiedProviderToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('CANCELLED');
  });

  it('STATE MACHINE: Cannot edit a listing once it has been CANCELLED (409 Conflict)', async () => {
    const res = await request(app)
      .patch(`/api/v1/listings/${createdListingId}`)
      .set('Authorization', `Bearer ${verifiedProviderToken}`)
      .send({
        title: 'Trying to resurrect cancelled listing'
      });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Modification forbidden: Listing cannot be edited in \'CANCELLED\' state');
  });

  it('DISCOVERY: GET /api/v1/listings/search/nearby returns active listings within radius with priority scores', async () => {
    const res = await request(app)
      .get('/api/v1/listings/search/nearby')
      .query({
        lat: 12.9716,
        lng: 77.5946,
        radius: 15
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('listings');
    expect(res.body.data).toHaveProperty('pagination');
    expect(Array.isArray(res.body.data.listings)).toBe(true);

    if (res.body.data.listings.length > 0) {
      const first = res.body.data.listings[0];
      expect(first).toHaveProperty('distance_km');
      expect(first).toHaveProperty('priority_score');
      expect(first.distance_km).toBeLessThanOrEqual(15);
      expect(first.status).toBe('AVAILABLE');
      // RULE 4: Exact address MUST be hidden from public discovery results
      expect(first.exact_address).toBeUndefined();
      expect(first).toHaveProperty('approximate_area');
    }
  });

  it('DISCOVERY: Should correctly filter by dietaryType and pricingMode', async () => {
    const res = await request(app)
      .get('/api/v1/listings/search/nearby')
      .query({
        lat: 12.9716,
        lng: 77.5946,
        radius: 20,
        dietaryType: 'VEGETARIAN',
        pricingMode: 'FREE'
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    res.body.data.listings.forEach((listing) => {
      expect(listing.dietary_type).toBe('VEGETARIAN');
      expect(listing.pricing_mode).toBe('FREE');
    });
  });
});
