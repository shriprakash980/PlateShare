/**
 * PlateShare - Authentication Routes
 */

const { Router } = require('express');
const authController = require('./auth.controller');
const validate = require('../../middlewares/validate.middleware');
const authenticateJwt = require('../../middlewares/auth.middleware');
const { registerSchema, loginSchema } = require('./auth.validation');

const router = Router();

router.post('/register', validate(registerSchema), (req, res, next) =>
  authController.register(req, res, next)
);

router.post('/login', validate(loginSchema), (req, res, next) =>
  authController.login(req, res, next)
);

router.post('/logout', authenticateJwt, (req, res, next) =>
  authController.logout(req, res, next)
);

router.get('/me', authenticateJwt, (req, res, next) =>
  authController.getMe(req, res, next)
);

module.exports = router;
