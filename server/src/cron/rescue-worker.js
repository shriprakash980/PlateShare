/**
 * PlateShare - Background Rescue Worker (Cron Tasks)
 * 
 * DESIGN DECISIONS:
 * 1. Automatic No-Show Release (Rule 5):
 *    When a consumer or NGO places a reservation hold, portions are locked for 45 minutes.
 *    If the recipient fails to show up and confirm the 6-digit pickup code before `held_until`,
 *    this worker automatically releases the stock back to the listing (restoring available_quantity)
 *    and resets the listing to 'AVAILABLE' so other hungry people can rescue it.
 * 
 * 2. Automatic Listing Expiry (Rule 2):
 *    Surplus food is perishable and strictly governed by food safety. Once `expires_at` has passed,
 *    this worker transitions the listing status to 'EXPIRED' to guarantee stale food is never distributed.
 * 
 * 3. Testable & Deterministic Architecture:
 *    The functions `releaseNoShows` and `expirePastListings` are exported directly and accept
 *    an optional `cutoffTime` parameter, allowing automated integration tests to simulate
 *    future clock ticks without artificial timers.
 */

const cron = require('node-cron');
const reservationRepository = require('../modules/reservations/reservation.repository');
const reservationService = require('../modules/reservations/reservation.service');
const logger = require('../utils/logger');

/**
 * Task A: Scans for reservations that exceeded their hold timeout without pickup
 */
const releaseNoShows = async (cutoffTime = new Date()) => {
  try {
    const expiredHolds = await reservationRepository.findExpiredHolds(cutoffTime);
    if (!expiredHolds || expiredHolds.length === 0) {
      return { processedCount: 0 };
    }

    logger.info(`[Rescue Worker] Found ${expiredHolds.length} expired reservation hold(s). Releasing stock...`);

    let processedCount = 0;
    for (const hold of expiredHolds) {
      try {
        await reservationService.transitionState({
          reservationId: hold.id,
          targetStatus: 'EXPIRED'
        });
        processedCount++;
        logger.info(
          `[Rescue Worker] Released no-show reservation ${hold.id}. Restored ${hold.quantity} portions to listing ${hold.listing_id}.`
        );
      } catch (itemErr) {
        logger.error(`[Rescue Worker] Failed to release hold ${hold.id}:`, itemErr);
      }
    }

    return { processedCount };
  } catch (err) {
    logger.error('[Rescue Worker] Error running releaseNoShows:', err);
    return { processedCount: 0, error: err.message };
  }
};

/**
 * Task B: Scans for food listings that exceeded their use-by expiration timestamp
 */
const expirePastListings = async (cutoffTime = new Date()) => {
  try {
    const pastDueListings = await reservationRepository.findPastDueListings(cutoffTime);
    if (!pastDueListings || pastDueListings.length === 0) {
      return { processedCount: 0 };
    }

    logger.info(`[Rescue Worker] Found ${pastDueListings.length} expired food listing(s). Transitioning to EXPIRED...`);

    let processedCount = 0;
    for (const listing of pastDueListings) {
      try {
        await reservationService.transitionState({
          listingId: listing.id,
          targetStatus: 'EXPIRED'
        });
        processedCount++;
        logger.info(`[Rescue Worker] Marked listing ${listing.id} ('${listing.title}') as EXPIRED.`);
      } catch (itemErr) {
        logger.error(`[Rescue Worker] Failed to expire listing ${listing.id}:`, itemErr);
      }
    }

    return { processedCount };
  } catch (err) {
    logger.error('[Rescue Worker] Error running expirePastListings:', err);
    return { processedCount: 0, error: err.message };
  }
};

/**
 * Initializes recurring cron jobs
 */
const initRescueCronJobs = () => {
  // Run every minute: * * * * *
  const task = cron.schedule('* * * * *', async () => {
    logger.debug('[Rescue Worker] Executing periodic rescue housekeeping...');
    await releaseNoShows();
    await expirePastListings();
  });

  logger.info('⏰ Rescue Worker cron scheduled: Monitoring no-shows and listing expirations every minute.');
  return task;
};

module.exports = {
  releaseNoShows,
  expirePastListings,
  initRescueCronJobs
};
