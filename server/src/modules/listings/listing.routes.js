/**
 * PlateShare - Food Listings Routes
 */

const { Router } = require('express');
const listingController = require('./listing.controller');
const authenticateJwt = require('../../middlewares/auth.middleware');
const authorizeRoles = require('../../middlewares/role.middleware');
const requireVerifiedProvider = require('../../middlewares/verification.middleware');
const upload = require('../../middlewares/upload.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createListingSchema,
  updateListingSchema,
  listingIdParamSchema,
  searchNearbySchema
} = require('./listing.validation');

const router = Router();

// Create new surplus food listing (Only verified providers)
router.post(
  '/',
  authenticateJwt,
  authorizeRoles('PROVIDER', 'ADMIN'),
  requireVerifiedProvider,
  upload.single('photo'),
  validate(createListingSchema),
  (req, res, next) => listingController.create(req, res, next)
);

// Get my food listings
router.get(
  '/my',
  authenticateJwt,
  authorizeRoles('PROVIDER', 'ADMIN'),
  (req, res, next) => listingController.getMyListings(req, res, next)
);

// Search nearby surplus food listings (PostGIS ST_DWithin + Priority score ranking)
router.get(
  '/search/nearby',
  validate(searchNearbySchema),
  (req, res, next) => listingController.searchNearby(req, res, next)
);

// Get single listing details
router.get(
  '/:id',
  validate(listingIdParamSchema),
  (req, res, next) => listingController.getById(req, res, next)
);

// Edit listing (Only owner provider and only while AVAILABLE)
router.patch(
  '/:id',
  authenticateJwt,
  authorizeRoles('PROVIDER', 'ADMIN'),
  validate(updateListingSchema),
  (req, res, next) => listingController.update(req, res, next)
);

// Withdraw listing (AVAILABLE -> CANCELLED)
router.patch(
  '/:id/withdraw',
  authenticateJwt,
  authorizeRoles('PROVIDER', 'ADMIN'),
  validate(listingIdParamSchema),
  (req, res, next) => listingController.withdraw(req, res, next)
);

module.exports = router;
