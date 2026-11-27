/**
 * PlateShare - Admin Governance Service Layer
 * Oversees organization verifications, listing moderation, and dispute/issue resolution
 */

const adminRepository = require('./admin.repository');
const authRepository = require('../auth/auth.repository');
const notificationService = require('../notifications/notification.service');
const feedbackService = require('../feedbacks/feedback.service');
const ApiError = require('../../utils/api-error');
const logger = require('../../utils/logger');

class AdminService {
  async getPendingVerifications() {
    return await adminRepository.findPendingOrganizations();
  }

  async getAllOrganizations() {
    return await adminRepository.findAllOrganizations();
  }

  /**
   * Approves or rejects a Provider or NGO profile and triggers notification
   */
  async decideVerification(type, id, status, notes = '', adminUser) {
    const isProvider = type.toLowerCase().startsWith('provider');
    const isNgo = type.toLowerCase().startsWith('ngo');

    if (!isProvider && !isNgo) {
      throw ApiError.badRequest("Organization type must be 'provider' or 'ngo'");
    }

    let updatedProfile;
    let userId;
    let orgName;

    if (isProvider) {
      updatedProfile = await adminRepository.updateProviderStatus(id, status, notes);
      if (!updatedProfile) {
        throw ApiError.notFound('Provider profile not found');
      }
      userId = updatedProfile.user_id;
      orgName = updatedProfile.organization_name;
    } else {
      updatedProfile = await adminRepository.updateNgoStatus(id, status, notes);
      if (!updatedProfile) {
        throw ApiError.notFound('NGO profile not found');
      }
      userId = updatedProfile.user_id;
      orgName = updatedProfile.organization_name;
    }

    logger.info(
      `[Admin Verification] ${type.toUpperCase()} '${orgName}' (ID: ${id}) set to ${status} by admin ${adminUser.email}`
    );

    // Notify User via In-App Notification and Email
    const user = await authRepository.findById(userId);
    if (user) {
      await notificationService.notifyVerificationStatusChange(user, orgName, status, notes);
    }

    return updatedProfile;
  }

  async getAllListings(statusFilter = null) {
    return await adminRepository.findAllListings(statusFilter);
  }

  async removeListing(listingId, reason, adminUser) {
    const result = await adminRepository.moderateListing(listingId, reason);
    if (!result) {
      throw ApiError.notFound('Listing not found');
    }
    logger.warn(
      `[Admin Moderation] Listing ${listingId} removed by admin ${adminUser.email}. Reason: "${reason || 'Safety/compliance takedown'}"`
    );
    return result;
  }

  async getReportedIssues() {
    return await feedbackService.getAdminIssues();
  }

  async resolveIssue(issueId) {
    return await feedbackService.resolveIssue(issueId);
  }
}

module.exports = new AdminService();
