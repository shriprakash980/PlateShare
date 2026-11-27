/**
 * PlateShare - Notifications Routing Layer
 */

const { Router } = require('express');
const notificationController = require('./notification.controller');
const authenticateJwt = require('../../middlewares/auth.middleware');

const router = Router();

router.use(authenticateJwt);

router.get('/', (req, res, next) => notificationController.getMy(req, res, next));
router.get('/unread-count', (req, res, next) => notificationController.getUnreadCount(req, res, next));
router.patch('/read-all', (req, res, next) => notificationController.markAllAsRead(req, res, next));
router.patch('/:id/read', (req, res, next) => notificationController.markAsRead(req, res, next));

module.exports = router;
