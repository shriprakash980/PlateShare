/**
 * PlateShare - Phase 1 Foundation & Health Probe Tests
 * Verifies standard API envelope, error middleware interceptor, and 404 handling.
 */

const request = require('supertest');
const app = require('../src/app');

describe('Phase 1 Foundation - Health & Gateway Endpoints', () => {
  it('GET /health should return 200 with service status UP and standardized response format', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('message');
    expect(res.body.data).toHaveProperty('status', 'UP');
    expect(res.body.data).toHaveProperty('uptimeSeconds');
  });

  it('GET /api/v1/health should return 200 with API version and environment metadata', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('PlateShare REST API');
    expect(res.body.data.version).toBe('1.0.0');
  });

  it('GET /api/v1/undefined-route should be intercepted by 404 handler and return standard ApiError envelope', async () => {
    const res = await request(app).get('/api/v1/undefined-route');
    expect(res.statusCode).toBe(404);
    expect(res.body).toHaveProperty('success', false);
    expect(res.body).toHaveProperty('statusCode', 404);
    expect(res.body.message).toContain('Route not found');
  });
});
