/**
 * PlateShare - Notifications Controller
 */

const notificationService = require('./notification.service');
const ApiResponse = require('../../utils/api-response');

class NotificationController {
  async getMy(req, res, next) {
    try {
      const list = await notificationService.getMyNotifications(req.user.id);
      return ApiResponse.success(res, list, 'Notifications retrieved');
    } catch (err) {
      next(err);
    }
  }

  async markAsRead(req, res, next) {
    try {
      const updated = await notificationService.markAsRead(req.params.id, req.user.id);
      return ApiResponse.success(res, updated, 'Notification marked as read');
    } catch (err) {
      next(err);
    }
  }

  async markAllAsRead(req, res, next) {
    try {
      await notificationService.markAllAsRead(req.user.id);
      return ApiResponse.success(res, null, 'All notifications marked as read');
    } catch (err) {
      next(err);
    }
  }

  async getUnreadCount(req, res, next) {
    try {
      const count = await notificationService.getUnreadCount(req.user.id);
      return ApiResponse.success(res, { count }, 'Unread notifications count');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new NotificationController();
