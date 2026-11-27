/**
 * PlateShare - Food Listings Business Service Layer
 * 
 * DESIGN DECISIONS:
 * 1. Centralized State Machine Enforcement (Core Rule 1):
 *    Transitioning or withdrawing a listing MUST be governed by valid states:
 *    - An active listing can only be edited or withdrawn while in 'AVAILABLE' status.
 *    - Once a reservation lock is placed ('RESERVED') or food is collected ('PICKED_UP'),
 *      withdrawal or mutation is forbidden to protect consumer/NGO fulfillment guarantees.
 * 2. Multi-Tenant Ownership Verification (IDOR Protection):
 *    Before any edit or cancellation, the service strictly checks:
 *    listing.provider_id === user.id. Provider A cannot tamper with Provider B's surplus items.
 * 3. Priority Score Formula:
 *    Calculates urgency based on time remaining until expiration and portion quantity.
 */

const listingRepository = require('./listing.repository');
const authRepository = require('../auth/auth.repository');
const ApiError = require('../../utils/api-error');
const { geocodeAddress } = require('../../utils/geo');

class ListingService {
  /**
   * Calculates a dynamic urgency priority score
   * Priority increases as remaining time approaches 0 and as quantity increases.
   */
  calculatePriorityScore(expiresAt, quantity) {
    const hoursRemaining = Math.max(0.1, (new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60));
    // Decay formula: score is inversely proportional to hours remaining
    const urgencyFactor = 100 / hoursRemaining;
    const volumeFactor = Math.min(50, quantity * 0.5);
    return Math.round((urgencyFactor + volumeFactor) * 100) / 100;
  }

  async createListing(user, data, file) {
    // 1. Verify provider status
    if (user.role !== 'ADMIN') {
      const profile = await authRepository.getProviderProfile(user.id);
      if (!profile || profile.verification_status !== 'VERIFIED') {
        throw ApiError.forbidden(
          'Publication rejected: You must be an admin-verified provider to list surplus food.'
        );
      }
    }

    // 2. Validate use-by time
    if (new Date(data.expiresAt).getTime() <= Date.now()) {
      throw ApiError.badRequest('Use-by time must be in the future.');
    }

    // 3. Discounted price check
    if (data.pricingMode === 'DISCOUNTED' && (!data.price || data.price <= 0)) {
      throw ApiError.badRequest('A discounted listing requires a price greater than 0.');
    }

    // 4. Geocode coordinates if not provided
    let lat = data.latitude;
    let lng = data.longitude;
    if (!lat || !lng) {
      const geocoded = await geocodeAddress(data.exactAddress || data.approximateArea);
      if (geocoded) {
        lat = geocoded.latitude;
        lng = geocoded.longitude;
      } else {
        lat = 12.9716; // Default to city center
        lng = 77.5946;
      }
    }

    // 5. Construct image URL if photo was uploaded
    const imageUrl = file ? `/uploads/${file.filename}` : null;

    // 6. Persist listing
    const listing = await listingRepository.create({
      providerId: user.id,
      title: data.title,
      description: data.description,
      foodType: data.foodType,
      dietaryType: data.dietaryType || 'VEGETARIAN',
      quantity: data.quantity,
      unit: data.unit || 'portions',
      cookedTime: data.cookedTime,
      expiresAt: data.expiresAt,
      exactAddress: data.exactAddress,
      approximateArea: data.approximateArea,
      latitude: lat,
      longitude: lng,
      imageUrl,
      perishableInstructions: data.perishableInstructions,
      pricingMode: data.pricingMode || 'FREE',
      price: data.pricingMode === 'DISCOUNTED' ? data.price : 0.00
    });

    return listing;
  }

  async getMyListings(user) {
    return await listingRepository.findByProviderId(user.id);
  }

  async getListingById(id, user) {
    const listing = await listingRepository.findById(id);
    if (!listing) {
      throw ApiError.notFound('Food listing not found');
    }

    // Exact address privacy: only the owner or an admin sees the exact address
    // (Consumers see exact address only upon making an active reservation in Phase 4)
    const isOwnerOrAdmin = user && (user.id === listing.provider_id || user.role === 'ADMIN');
    if (!isOwnerOrAdmin) {
      return {
        ...listing,
        exact_address: undefined // Obscured for public view
      };
    }

    return listing;
  }

  async updateListing(id, user, updateData) {
    // 1. Fetch existing listing
    const listing = await listingRepository.findById(id);
    if (!listing) {
      throw ApiError.notFound('Food listing not found');
    }

    // 2. Ownership Check (IDOR prevention)
    if (listing.provider_id !== user.id && user.role !== 'ADMIN') {
      throw ApiError.forbidden('Access denied: You do not have permission to edit this listing');
    }

    // 3. State Machine Invariant: Edit allowed ONLY while AVAILABLE
    if (listing.status !== 'AVAILABLE') {
      throw ApiError.conflict(
        `Modification forbidden: Listing cannot be edited in '${listing.status}' state.`
      );
    }

    // 4. Date validation if changing use-by time
    if (updateData.expiresAt && new Date(updateData.expiresAt).getTime() <= Date.now()) {
      throw ApiError.badRequest('Use-by time must be in the future.');
    }

    // 5. Discounted price validation
    const targetMode = updateData.pricingMode || listing.pricing_mode;
    const targetPrice = updateData.price !== undefined ? updateData.price : listing.price;
    if (targetMode === 'DISCOUNTED' && targetPrice <= 0) {
      throw ApiError.badRequest('A discounted listing requires a price greater than 0.');
    }

    return await listingRepository.update(id, updateData);
  }

  async withdrawListing(id, user) {
    // 1. Fetch existing listing
    const listing = await listingRepository.findById(id);
    if (!listing) {
      throw ApiError.notFound('Food listing not found');
    }

    // 2. Ownership Check
    if (listing.provider_id !== user.id && user.role !== 'ADMIN') {
      throw ApiError.forbidden('Access denied: You do not have permission to withdraw this listing');
    }

    // 3. State Machine Invariant: Withdraw allowed ONLY while AVAILABLE
    if (listing.status !== 'AVAILABLE') {
      throw ApiError.conflict(
        `Withdrawal forbidden: Listing cannot be cancelled while in '${listing.status}' status (e.g. pending reservations exist).`
      );
    }

    // 4. Perform state transition: AVAILABLE -> CANCELLED
    return await listingRepository.updateStatus(id, 'CANCELLED');
  }

  /**
   * Discovers surplus food nearby using PostGIS ST_DWithin and Priority Ranking
   */
  async searchNearby(query) {
    return await listingRepository.findNearby(query);
  }
}

module.exports = new ListingService();
