/**
 * PlateShare - Notifications Business Service Layer
 * Dual-Channel Dispatch: In-App Database Row + Asynchronous Nodemailer Email
 */

const notificationRepository = require('./notification.repository');
const mailer = require('../../utils/mailer');
const logger = require('../../utils/logger');

class NotificationService {
  /**
   * Dispatches an in-app notification and optional email
   */
  async notify({ userId, userEmail, type, title, message, metadata = {}, emailTask = null }) {
    // 1. Create In-App Notification Record
    const notification = await notificationRepository.create({
      userId,
      type,
      title,
      message,
      metadata
    });

    // 2. Asynchronously Dispatch Email via Nodemailer (Non-blocking)
    if (userEmail && emailTask && typeof emailTask === 'function') {
      emailTask()
        .then((res) => {
          logger.debug(`Email notification sent to ${userEmail} for type ${type}`);
        })
        .catch((err) => {
          logger.warn(`Failed to dispatch email notification to ${userEmail}: ${err.message}`);
        });
    }

    return notification;
  }

  // Event: New surplus food listing nearby
  async notifyNewNearbyListing(listing, users = []) {
    for (const u of users) {
      await this.notify({
        userId: u.id,
        userEmail: u.email,
        type: 'SYSTEM',
        title: `🍲 New Surplus Food: ${listing.title}`,
        message: `${listing.title} (${listing.available_quantity || listing.quantity} ${listing.unit}) available in ${listing.approximate_area}.`,
        metadata: { listingId: listing.id },
        emailTask: () => mailer.sendNewListingNearbyEmail(u.email, listing)
      });
    }
  }

  // Event: Reservation hold created
  async notifyReservationCreated(reservation, consumerUser, providerUser) {
    // Notify Reserving Consumer/NGO
    if (consumerUser) {
      await this.notify({
        userId: consumerUser.id,
        userEmail: consumerUser.email,
        type: 'RESERVATION_CREATED',
        title: '🎟️ Food Reservation Confirmed',
        message: `Your pickup code is ${reservation.pickup_code}. Exact location: ${reservation.exact_address || reservation.listing_exact_address}.`,
        metadata: { reservationId: reservation.id, pickupCode: reservation.pickup_code },
        emailTask: () => mailer.sendReservationConfirmedEmail(consumerUser.email, reservation)
      });
    }

    // Notify Provider
    if (providerUser) {
      await this.notify({
        userId: providerUser.id,
        userEmail: providerUser.email,
        type: 'RESERVATION_CREATED',
        title: '📦 New Incoming Food Reservation',
        message: `${consumerUser?.fullName || 'A recipient'} reserved ${reservation.quantity} portions of "${reservation.listing_title}".`,
        metadata: { reservationId: reservation.id, quantity: reservation.quantity }
      });
    }
  }

  // Event: Organization verification status updated by Admin
  async notifyVerificationStatusChange(user, orgName, status, notes = '') {
    const isApproved = status === 'VERIFIED';
    return await this.notify({
      userId: user.id,
      userEmail: user.email,
      type: isApproved ? 'ORG_VERIFIED' : 'ORG_REJECTED',
      title: isApproved ? '🎉 Organization Approved!' : 'Organization Verification Update',
      message: `Your organization "${orgName}" has been updated to ${status}.${notes ? ` Notes: ${notes}` : ''}`,
      metadata: { status, notes, orgName },
      emailTask: () => mailer.sendVerificationStatusEmail(user.email, orgName, status, notes)
    });
  }

  // Event: Listing expired
  async notifyListingExpired(listing, providerUser) {
    if (providerUser) {
      await this.notify({
        userId: providerUser.id,
        userEmail: providerUser.email,
        type: 'LISTING_EXPIRED',
        title: `⚠️ Listing Expired: ${listing.title}`,
        message: `Your surplus food listing "${listing.title}" reached its use-by deadline and is now marked EXPIRED.`,
        metadata: { listingId: listing.id },
        emailTask: () => mailer.sendListingExpiredEmail(providerUser.email, listing)
      });
    }
  }

  // Read / Query methods
  async getMyNotifications(userId, limit = 50) {
    return await notificationRepository.findByUserId(userId, limit);
  }

  async markAsRead(id, userId) {
    return await notificationRepository.markAsRead(id, userId);
  }

  async markAllAsRead(userId) {
    return await notificationRepository.markAllAsRead(userId);
  }

  async getUnreadCount(userId) {
    return await notificationRepository.countUnread(userId);
  }
}

module.exports = new NotificationService();
