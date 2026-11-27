/**
 * PlateShare - Food Listings Controller
 */

const listingService = require('./listing.service');
const ApiResponse = require('../../utils/api-response');

class ListingController {
  async create(req, res, next) {
    try {
      const listing = await listingService.createListing(req.user, req.body, req.file);
      return ApiResponse.created(res, listing, 'Food listing published successfully');
    } catch (error) {
      next(error);
    }
  }

  async getMyListings(req, res, next) {
    try {
      const listings = await listingService.getMyListings(req.user);
      return ApiResponse.success(res, listings, 'Provider listings retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const listing = await listingService.getListingById(req.params.id, req.user);
      return ApiResponse.success(res, listing, 'Food listing details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const updated = await listingService.updateListing(req.params.id, req.user, req.body);
      return ApiResponse.success(res, updated, 'Food listing updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async withdraw(req, res, next) {
    try {
      const withdrawn = await listingService.withdrawListing(req.params.id, req.user);
      return ApiResponse.success(res, withdrawn, 'Food listing withdrawn and marked CANCELLED');
    } catch (error) {
      next(error);
    }
  }

  async searchNearby(req, res, next) {
    try {
      const data = await listingService.searchNearby(req.query);
      return ApiResponse.success(res, data, 'Nearby surplus food listings retrieved');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ListingController();
