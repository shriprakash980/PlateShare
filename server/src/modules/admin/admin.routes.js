/**
 * PlateShare - Admin Governance Routing Layer
 * Strict RBAC: Accessible ONLY by authenticated users with role === 'ADMIN'
 */

const { Router } = require('express');
const adminController = require('./admin.controller');
const authenticateJwt = require('../../middlewares/auth.middleware');
const authorizeRoles = require('../../middlewares/role.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  verificationDecisionSchema,
  orgParamSchema,
  moderateListingSchema
} = require('./admin.validation');

const router = Router();

// Enforce Admin RBAC Barrier
router.use(authenticateJwt);
router.use(authorizeRoles('ADMIN'));

// 1. Organization Verification Endpoints
router.get('/verifications/pending', (req, res, next) =>
  adminController.getPendingVerifications(req, res, next)
);

router.get('/organizations', (req, res, next) =>
  adminController.getAllOrganizations(req, res, next)
);

router.patch(
  '/verifications/:type/:id',
  validate(orgParamSchema),
  validate(verificationDecisionSchema),
  (req, res, next) => adminController.decideVerification(req, res, next)
);

// 2. Listing Moderation Endpoints
router.get('/listings', (req, res, next) =>
  adminController.getAllListings(req, res, next)
);

router.delete(
  '/listings/:id',
  validate(moderateListingSchema),
  (req, res, next) => adminController.removeListing(req, res, next)
);

// 3. Issue & Dispute Management Endpoints
router.get('/issues', (req, res, next) =>
  adminController.getReportedIssues(req, res, next)
);

router.patch('/issues/:id/resolve', (req, res, next) =>
  adminController.resolveIssue(req, res, next)
);

module.exports = router;
