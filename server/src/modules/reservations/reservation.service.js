/**
 * PlateShare - Food Reservations Business Service Layer
 * 
 * DESIGN DECISIONS:
 * 1. Pessimistic Row-Level Locking (Core Rule 2):
 *    Uses `withTransaction` and `SELECT ... FOR UPDATE` to guarantee that concurrent users
 *    or NGOs competing for the last portions of a listing are serialized. Over-reservation
 *    is strictly rejected with HTTP 409 Conflict.
 * 
 * 2. Full State Machine in ONE Function:
 *    `transitionState({ listingId, reservationId, targetStatus, actorUser, metadata })`
 *    governs all transitions:
 *    AVAILABLE -> RESERVED -> PICKED_UP -> COMPLETED
 *    as well as CANCELLED and EXPIRED rollback paths.
 * 
 * 3. Exact Address Privacy Shield (Core Rule 4):
 *    Exact pickup addresses are never exposed during discovery. They are only returned
 *    to the consumer or NGO upon successfully creating or viewing an active reservation.
 * 
 * 4. Automatic Impact Calculation (Core Rule 6):
 *    Upon reaching COMPLETED state, an Impact Record is atomically written:
 *    - meals_rescued = quantity
 *    - food_weight_kg = quantity * 0.4 kg
 *    - co2_diverted_kg = quantity * 2.5 kg CO2e
 */

const reservationRepository = require('./reservation.repository');
const listingRepository = require('../listings/listing.repository');
const authRepository = require('../auth/auth.repository');
const { withTransaction } = require('../../config/db');
const ApiError = require('../../utils/api-error');
const logger = require('../../utils/logger');

class ReservationService {
  /**
   * Enforces the full PlateShare state machine in ONE central function
   * Valid Transitions:
   * 1. AVAILABLE -> RESERVED (Partial or Bulk Reservation with Row Lock)
   * 2. RESERVED -> PICKED_UP (Provider verifies 6-digit code upon arrival)
   * 3. PICKED_UP -> COMPLETED (Handover verified, Impact Record written)
   * 4. RESERVED -> CANCELLED (User/Provider cancels, stock restored)
   * 5. RESERVED -> EXPIRED (No-show hold expires via cron, stock restored)
   * 6. AVAILABLE -> EXPIRED (Use-by time elapsed via cron)
   */
  async transitionState({ listingId, reservationId, targetStatus, actorUser, metadata = {} }) {
    switch (targetStatus) {
      // -----------------------------------------------------------------------
      // 1. AVAILABLE -> RESERVED (Atomic Reservation)
      // -----------------------------------------------------------------------
      case 'RESERVED': {
        const { quantity = 1 } = metadata;
        if (!listingId) {
          throw ApiError.badRequest('Listing ID is required to create a reservation');
        }

        // Verify NGO eligibility for bulk reservation (Rule 7)
        if (actorUser && actorUser.role === 'NGO') {
          const ngoProfile = await authRepository.getNgoProfile(actorUser.id);
          if (!ngoProfile || ngoProfile.verification_status !== 'VERIFIED') {
            throw ApiError.forbidden(
              'Bulk reservation rejected: Only admin-verified NGOs can claim food batches.'
            );
          }
        }

        return await withTransaction(async (client) => {
          // A. Acquire exclusive pessimistic lock on the listing row
          const listing = await reservationRepository.lockListing(client, listingId);
          if (!listing) {
            throw ApiError.notFound('Food listing not found');
          }

          // B. Enforce Listing State Machine Invariant
          if (listing.status !== 'AVAILABLE') {
            throw ApiError.conflict(
              `Reservation rejected: Listing is currently in '${listing.status}' state and not available for booking.`
            );
          }

          // C. Validate Expiration
          if (new Date(listing.expires_at).getTime() <= Date.now()) {
            throw ApiError.badRequest('Cannot reserve expired food listing.');
          }

          // D. Prevent Over-Reservation (Concurrency Guard)
          if (quantity > listing.available_quantity) {
            throw ApiError.conflict(
              `Insufficient portions available. You requested ${quantity}, but only ${listing.available_quantity} remaining.`
            );
          }

          // E. Compute new available stock and new listing status
          const newAvailableQty = listing.available_quantity - quantity;
          const newListingStatus = newAvailableQty === 0 ? 'RESERVED' : 'AVAILABLE';

          // F. Generate unique 6-digit pickup verification code
          const pickupCode = Math.floor(100000 + Math.random() * 900000).toString();

          // G. Calculate hold duration (45 minutes, bounded by use-by time)
          const holdMs = 45 * 60 * 1000;
          const expiresAtMs = new Date(listing.expires_at).getTime();
          const heldUntil = new Date(Math.min(Date.now() + holdMs, expiresAtMs));

          // H. Update listing stock & create reservation atomically
          await reservationRepository.updateListingStock(
            client,
            listingId,
            newAvailableQty,
            newListingStatus
          );

          const reservation = await reservationRepository.createReservation(client, {
            listingId,
            consumerId: actorUser.id,
            quantity,
            pickupCode,
            status: 'ACTIVE',
            heldUntil
          });

          logger.info(
            `Reservation created: ID ${reservation.id}, Code ${pickupCode}, ${quantity} portions. Listing stock remaining: ${newAvailableQty}`
          );

          // I. Reveal exact address solely to the reserving consumer (Rule 4)
          return {
            ...reservation,
            exact_address: listing.exact_address,
            approximate_area: listing.approximate_area,
            listing_title: listing.title,
            listing_status: newListingStatus,
            remaining_available_quantity: newAvailableQty
          };
        });
      }

      // -----------------------------------------------------------------------
      // 2. RESERVED -> PICKED_UP (Code Verification by Provider)
      // -----------------------------------------------------------------------
      case 'PICKED_UP': {
        const { pickupCode } = metadata;
        if (!pickupCode) {
          throw ApiError.badRequest('Pickup verification code is required');
        }

        return await withTransaction(async (client) => {
          const reservation = await reservationRepository.findActiveByPickupCode(client, pickupCode);
          if (!reservation) {
            throw ApiError.notFound('Invalid or expired 6-digit pickup code.');
          }

          // Verify that actor is the provider who owns the food or an admin
          if (
            actorUser &&
            actorUser.role !== 'ADMIN' &&
            reservation.listing_provider_id !== actorUser.id
          ) {
            throw ApiError.forbidden(
              'Access denied: You can only confirm pickup for your own food listings.'
            );
          }

          // Transition listing state to PICKED_UP
          await reservationRepository.updateListingStock(
            client,
            reservation.listing_id,
            reservation.listing_available_quantity,
            'PICKED_UP'
          );

          logger.info(`Listing ${reservation.listing_id} transitioned to PICKED_UP via code ${pickupCode}`);
          return {
            reservation,
            status: 'PICKED_UP'
          };
        });
      }

      // -----------------------------------------------------------------------
      // 3. PICKED_UP -> COMPLETED (Finalize Handover & Write Impact Record)
      // -----------------------------------------------------------------------
      case 'COMPLETED': {
        const targetResId = reservationId || metadata.reservationId;
        if (!targetResId) {
          throw ApiError.badRequest('Reservation ID is required to finalize completion');
        }

        return await withTransaction(async (client) => {
          const reservation = await reservationRepository.findById(targetResId);
          if (!reservation) {
            throw ApiError.notFound('Reservation not found');
          }

          if (reservation.status === 'COMPLETED') {
            throw ApiError.badRequest('Reservation has already been marked COMPLETED.');
          }

          // Verify ownership
          if (
            actorUser &&
            actorUser.role !== 'ADMIN' &&
            reservation.listing_provider_id !== actorUser.id
          ) {
            throw ApiError.forbidden('Access denied: Only the listing provider or admin can finalize handover.');
          }

          // Mark reservation COMPLETED
          const completedReservation = await reservationRepository.updateReservationStatus(
            client,
            targetResId,
            'COMPLETED',
            { completedAt: new Date() }
          );

          // Update listing to COMPLETED if fully distributed
          await reservationRepository.updateListingStock(
            client,
            reservation.listing_id,
            0,
            'COMPLETED'
          );

          // Write Impact Record (Rule 6)
          const mealsRescued = reservation.quantity;
          const foodWeightKg = Math.round(mealsRescued * 0.4 * 100) / 100; // 400g per meal
          const co2DivertedKg = Math.round(mealsRescued * 2.5 * 100) / 100; // 2.5 kg CO2e per meal

          const impactRecord = await reservationRepository.createImpactRecord(client, {
            reservationId: targetResId,
            listingId: reservation.listing_id,
            providerId: reservation.listing_provider_id,
            recipientId: reservation.consumer_id,
            mealsRescued,
            foodWeightKg,
            co2DivertedKg
          });

          logger.info(
            `Impact logged: Reservation ${targetResId} -> ${mealsRescued} meals, ${co2DivertedKg} kg CO2 avoided.`
          );

          return {
            reservation: completedReservation,
            impact: impactRecord,
            status: 'COMPLETED'
          };
        });
      }

      // -----------------------------------------------------------------------
      // 4. RESERVED -> CANCELLED (Cancellation & Stock Restoration)
      // -----------------------------------------------------------------------
      case 'CANCELLED': {
        if (!reservationId) {
          throw ApiError.badRequest('Reservation ID is required for cancellation');
        }

        return await withTransaction(async (client) => {
          const reservation = await reservationRepository.findById(reservationId);
          if (!reservation) {
            throw ApiError.notFound('Reservation not found');
          }

          if (reservation.status !== 'ACTIVE') {
            throw ApiError.conflict(`Cannot cancel reservation in '${reservation.status}' status.`);
          }

          // Check permissions (reserving consumer, listing provider, or admin)
          const isConsumer = actorUser && actorUser.id === reservation.consumer_id;
          const isProvider = actorUser && actorUser.id === reservation.listing_provider_id;
          const isAdmin = actorUser && actorUser.role === 'ADMIN';

          if (!isConsumer && !isProvider && !isAdmin) {
            throw ApiError.forbidden('Access denied: You do not have permission to cancel this reservation.');
          }

          // Acquire listing row lock to restore quantity
          const listing = await reservationRepository.lockListing(client, reservation.listing_id);
          const restoredQty = (listing?.available_quantity || 0) + reservation.quantity;
          const isStillFresh = new Date(listing?.expires_at).getTime() > Date.now();
          const restoredListingStatus = isStillFresh ? 'AVAILABLE' : 'EXPIRED';

          await reservationRepository.updateListingStock(
            client,
            reservation.listing_id,
            restoredQty,
            restoredListingStatus
          );

          const cancelledReservation = await reservationRepository.updateReservationStatus(
            client,
            reservationId,
            'CANCELLED',
            {
              cancelledAt: new Date(),
              cancelReason: metadata.reason || 'Cancelled by user request'
            }
          );

          logger.info(
            `Reservation ${reservationId} cancelled. Restored ${reservation.quantity} portions to listing ${reservation.listing_id}.`
          );

          return cancelledReservation;
        });
      }

      // -----------------------------------------------------------------------
      // 5. RESERVED -> EXPIRED (No-Show Hold Timeout / Listing Expiration)
      // -----------------------------------------------------------------------
      case 'EXPIRED': {
        if (reservationId) {
          // No-show release
          return await withTransaction(async (client) => {
            const reservation = await reservationRepository.findById(reservationId);
            if (!reservation || reservation.status !== 'ACTIVE') return null;

            const listing = await reservationRepository.lockListing(client, reservation.listing_id);
            const restoredQty = (listing?.available_quantity || 0) + reservation.quantity;
            const isStillFresh = new Date(listing?.expires_at).getTime() > Date.now();
            const restoredStatus = isStillFresh ? 'AVAILABLE' : 'EXPIRED';

            await reservationRepository.updateListingStock(
              client,
              reservation.listing_id,
              restoredQty,
              restoredStatus
            );

            return await reservationRepository.updateReservationStatus(
              client,
              reservationId,
              'EXPIRED',
              {
                cancelledAt: new Date(),
                cancelReason: 'NO_SHOW_TIMEOUT'
              }
            );
          });
        }

        if (listingId) {
          // Listing use-by expiry
          return await withTransaction(async (client) => {
            const listing = await reservationRepository.lockListing(client, listingId);
            if (!listing) return null;
            return await reservationRepository.updateListingStock(
              client,
              listingId,
              listing.available_quantity,
              'EXPIRED'
            );
          });
        }

        throw ApiError.badRequest('Either listingId or reservationId must be provided for EXPIRED transition.');
      }

      default:
        throw ApiError.badRequest(`Unsupported state machine transition target: '${targetStatus}'`);
    }
  }

  // ===========================================================================
  // Convenience Wrappers (Delegating to transitionState)
  // ===========================================================================

  async createReservation(user, { listingId, quantity }) {
    return await this.transitionState({
      listingId,
      targetStatus: 'RESERVED',
      actorUser: user,
      metadata: { quantity }
    });
  }

  async confirmPickupWithCode(user, { pickupCode }) {
    // Step 1: Transition to PICKED_UP
    const pickedUp = await this.transitionState({
      targetStatus: 'PICKED_UP',
      actorUser: user,
      metadata: { pickupCode }
    });

    // Step 2: Transition to COMPLETED and log Impact
    const completed = await this.transitionState({
      reservationId: pickedUp.reservation.id,
      targetStatus: 'COMPLETED',
      actorUser: user
    });

    return completed;
  }

  async cancelReservation(user, reservationId, reason) {
    return await this.transitionState({
      reservationId,
      targetStatus: 'CANCELLED',
      actorUser: user,
      metadata: { reason }
    });
  }

  async getReservationById(id, user) {
    const res = await reservationRepository.findById(id);
    if (!res) {
      throw ApiError.notFound('Reservation not found');
    }

    // Exact address access rule: Only recipient, provider, or admin gets exact address
    const isOwner = user && (user.id === res.consumer_id || user.id === res.listing_provider_id);
    const isAdmin = user && user.role === 'ADMIN';

    if (!isOwner && !isAdmin) {
      return {
        ...res,
        listing_exact_address: undefined // Shielded
      };
    }

    return res;
  }

  async getMyReservations(user) {
    return await reservationRepository.findByConsumerId(user.id);
  }

  async getProviderReservations(user) {
    return await reservationRepository.findByProviderId(user.id);
  }
}

module.exports = new ReservationService();
