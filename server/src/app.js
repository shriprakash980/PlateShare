/**
 * PlateShare - Express Application Configuration
 * 
 * DESIGN DECISION (WHY SEPARATE app.js FROM server.js?):
 * Separating the Express `app` instantiation from HTTP listener `server.listen()`
 * is a critical software engineering pattern. It allows us to import `app` directly
 * in Supertest integration test suites (e.g. `request(app).get('/health')`) without
 * binding to a real TCP port, preventing "EADDRINUSE" port collisions during automated tests.
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const fs = require('fs');
const path = require('path');

const env = require('./config/env');
const { testConnection } = require('./config/db');
const errorHandler = require('./middlewares/error.middleware');
const ApiResponse = require('./utils/api-response');
const ApiError = require('./utils/api-error');

const app = express();

// =============================================================================
// Security & Utility Middlewares
// =============================================================================
// 1. HTTP Security Headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// 2. Cross-Origin Resource Sharing
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

// 3. Request Logging (HTTP access log)
if (env.NODE_ENV !== 'test') {
  app.use(morgan(':date[iso] :method :url :status :res[content-length] - :response-time ms'));
}

// 4. Body Parsers with DoS Protection Limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 5. Static File Serving (Uploaded Food Images)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// =============================================================================
// Health Check & Diagnostic Probes
// =============================================================================
app.get('/health', async (req, res, next) => {
  try {
    const isDbAlive = await testConnection();
    return ApiResponse.success(res, {
      status: 'UP',
      uptimeSeconds: Math.floor(process.uptime()),
      database: isDbAlive ? 'CONNECTED' : 'DISCONNECTED',
      timestamp: new Date().toISOString()
    }, 'PlateShare Service is healthy');
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/health', async (req, res, next) => {
  try {
    const isDbAlive = await testConnection();
    return ApiResponse.success(res, {
      service: 'PlateShare REST API',
      version: '1.0.0',
      database: isDbAlive ? 'ONLINE' : 'DEGRADED',
      environment: env.NODE_ENV
    }, 'API v1 Gateway operational');
  } catch (error) {
    next(error);
  }
});

// =============================================================================
// API Routes
// =============================================================================
const authRoutes = require('./modules/auth/auth.routes');
const listingRoutes = require('./modules/listings/listing.routes');
const reservationRoutes = require('./modules/reservations/reservation.routes');
const notificationRoutes = require('./modules/notifications/notification.routes');
const feedbackRoutes = require('./modules/feedbacks/feedback.routes');
const adminRoutes = require('./modules/admin/admin.routes');

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/listings', listingRoutes);
app.use('/api/v1/reservations', reservationRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/feedbacks', feedbackRoutes);
app.use('/api/v1/admin', adminRoutes);

// Serve built React frontend in production if client/dist exists
const clientDistPath = path.join(__dirname, '../../client/dist');
if (fs.existsSync(path.join(clientDistPath, 'index.html'))) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.originalUrl.startsWith('/api')) {
      return next();
    }
    return res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// 404 Handler for undefined API routes
app.use((req, res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
});

// Central Error Interceptor Middleware
app.use(errorHandler);

module.exports = app;
