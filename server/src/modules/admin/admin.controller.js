/**
 * PlateShare - Admin Governance Controller
 */

const adminService = require('./admin.service');
const ApiResponse = require('../../utils/api-response');

class AdminController {
  async getPendingVerifications(req, res, next) {
    try {
      const data = await adminService.getPendingVerifications();
      return ApiResponse.success(res, data, 'Pending organization verifications retrieved');
    } catch (err) {
      next(err);
    }
  }

  async getAllOrganizations(req, res, next) {
    try {
      const data = await adminService.getAllOrganizations();
      return ApiResponse.success(res, data, 'All organizations retrieved');
    } catch (err) {
      next(err);
    }
  }

  async decideVerification(req, res, next) {
    try {
      const { type, id } = req.params;
      const { status, notes } = req.body;
      const updated = await adminService.decideVerification(type, id, status, notes, req.user);
      return ApiResponse.success(
        res,
        updated,
        `Organization verification status updated to ${status}. Notification dispatched.`
      );
    } catch (err) {
      next(err);
    }
  }

  async getAllListings(req, res, next) {
    try {
      const listings = await adminService.getAllListings(req.query.status);
      return ApiResponse.success(res, listings, 'Platform listings retrieved for moderation');
    } catch (err) {
      next(err);
    }
  }

  async removeListing(req, res, next) {
    try {
      const removed = await adminService.removeListing(req.params.id, req.body?.reason, req.user);
      return ApiResponse.success(res, removed, 'Listing removed by administrator moderation');
    } catch (err) {
      next(err);
    }
  }

  async getReportedIssues(req, res, next) {
    try {
      const issues = await adminService.getReportedIssues();
      return ApiResponse.success(res, issues, 'Reported customer issues retrieved');
    } catch (err) {
      next(err);
    }
  }

  async resolveIssue(req, res, next) {
    try {
      const resolved = await adminService.resolveIssue(req.params.id);
      return ApiResponse.success(res, resolved, 'Issue marked as resolved');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AdminController();
