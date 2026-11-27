/**
 * PlateShare - Feedbacks Routing Layer
 */

const { Router } = require('express');
const feedbackController = require('./feedback.controller');
const authenticateJwt = require('../../middlewares/auth.middleware');
const authorizeRoles = require('../../middlewares/role.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createFeedbackSchema,
  feedbackIdParamSchema
} = require('./feedback.validation');

const router = Router();

router.use(authenticateJwt);

// Submit feedback for a completed pickup (Consumers and NGOs)
router.post(
  '/',
  validate(createFeedbackSchema),
  (req, res, next) => feedbackController.create(req, res, next)
);

// View reported issues (Admin only)
router.get(
  '/issues',
  authorizeRoles('ADMIN'),
  (req, res, next) => feedbackController.getAdminIssues(req, res, next)
);

// Mark an issue as resolved (Admin only)
router.patch(
  '/issues/:id/resolve',
  authorizeRoles('ADMIN'),
  validate(feedbackIdParamSchema),
  (req, res, next) => feedbackController.resolveIssue(req, res, next)
);

module.exports = router;
