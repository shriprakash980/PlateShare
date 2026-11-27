/**
 * PlateShare - Feedbacks Business Service Layer
 * Enforces one feedback per completed reservation and manages issue escalation
 */

const feedbackRepository = require('./feedback.repository');
const reservationRepository = require('../reservations/reservation.repository');
const notificationService = require('../notifications/notification.service');
const ApiError = require('../../utils/api-error');
const logger = require('../../utils/logger');

class FeedbackService {
  async createFeedback(user, {
    reservationId,
    rating,
    comment,
    issueType = 'NONE',
    issueDescription
  }) {
    // 1. Fetch reservation
    const reservation = await reservationRepository.findById(reservationId);
    if (!reservation) {
      throw ApiError.notFound('Reservation not found');
    }

    // 2. Precondition Invariant: Must be COMPLETED (after pickup)
    if (reservation.status !== 'COMPLETED') {
      throw ApiError.badRequest(
        `Feedback rejected: Ratings and issue reports can only be submitted after food pickup is COMPLETED (current status: '${reservation.status}').`
      );
    }

    // 3. Ownership Check: Only the reserving recipient or Admin can leave feedback
    if (reservation.consumer_id !== user.id && user.role !== 'ADMIN') {
      throw ApiError.forbidden('Access denied: You can only review your own food reservations.');
    }

    // 4. Duplicate Feedback Rejection (One feedback per reservation)
    const existing = await feedbackRepository.findByReservationId(reservationId);
    if (existing) {
      throw ApiError.conflict(
        'Duplicate feedback rejected: You have already submitted a review for this reservation.'
      );
    }

    // 5. Persist Feedback
    const feedback = await feedbackRepository.create({
      reservationId,
      reviewerId: user.id,
      revieweeId: reservation.listing_provider_id,
      rating,
      comment,
      issueType,
      issueDescription
    });

    logger.info(
      `Feedback created: Reservation ${reservationId}, Rating ${rating}/5, Issue: ${issueType}`
    );

    // 6. Notify provider or admin if an issue is reported
    if (issueType && issueType !== 'NONE') {
      logger.warn(
        `[Issue Report] User ${user.email} reported issue '${issueType}' on listing ${reservation.listing_id}: "${issueDescription}"`
      );
    }

    return feedback;
  }

  async getAdminIssues() {
    return await feedbackRepository.findAllIssues();
  }

  async resolveIssue(id) {
    const updated = await feedbackRepository.resolveIssue(id);
    if (!updated) {
      throw ApiError.notFound('Reported issue record not found');
    }
    return updated;
  }
}

module.exports = new FeedbackService();
