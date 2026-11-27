/**
 * PlateShare - Reservations Routing Layer
 */

const { Router } = require('express');
const reservationController = require('./reservation.controller');
const authenticateJwt = require('../../middlewares/auth.middleware');
const authorizeRoles = require('../../middlewares/role.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createReservationSchema,
  confirmPickupSchema,
  cancelReservationSchema,
  reservationIdParamSchema
} = require('./reservation.validation');

const router = Router();

// All reservation endpoints require an authenticated user
router.use(authenticateJwt);

// Create new reservation (Consumers and NGOs)
router.post(
  '/',
  authorizeRoles('CONSUMER', 'NGO', 'ADMIN'),
  validate(createReservationSchema),
  (req, res, next) => reservationController.create(req, res, next)
);

// Get my reservations (Consumer/NGO view)
router.get(
  '/my',
  authorizeRoles('CONSUMER', 'NGO', 'ADMIN'),
  (req, res, next) => reservationController.getMy(req, res, next)
);

// Get incoming reservations for provider's listings
router.get(
  '/provider',
  authorizeRoles('PROVIDER', 'ADMIN'),
  (req, res, next) => reservationController.getProviderReservations(req, res, next)
);

// Provider verifies 6-digit pickup code and completes handover
router.post(
  '/confirm-pickup',
  authorizeRoles('PROVIDER', 'ADMIN'),
  validate(confirmPickupSchema),
  (req, res, next) => reservationController.confirmPickup(req, res, next)
);

// Get specific reservation by ID
router.get(
  '/:id',
  validate(reservationIdParamSchema),
  (req, res, next) => reservationController.getById(req, res, next)
);

// Cancel an active reservation (releases held portions)
router.post(
  '/:id/cancel',
  validate(reservationIdParamSchema),
  validate(cancelReservationSchema),
  (req, res, next) => reservationController.cancel(req, res, next)
);

module.exports = router;
