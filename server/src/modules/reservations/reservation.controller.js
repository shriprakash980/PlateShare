/**
 * PlateShare - Reservations Controller Layer
 */

const reservationService = require('./reservation.service');
const ApiResponse = require('../../utils/api-response');

class ReservationController {
  async create(req, res, next) {
    try {
      const reservation = await reservationService.createReservation(req.user, req.body);
      return ApiResponse.created(
        res,
        reservation,
        'Food reservation secured successfully. Present your 6-digit code at pickup.'
      );
    } catch (err) {
      next(err);
    }
  }

  async confirmPickup(req, res, next) {
    try {
      const result = await reservationService.confirmPickupWithCode(req.user, req.body);
      return ApiResponse.success(
        res,
        result,
        'Pickup verified successfully. Food handed over and impact recorded.'
      );
    } catch (err) {
      next(err);
    }
  }

  async cancel(req, res, next) {
    try {
      const cancelled = await reservationService.cancelReservation(
        req.user,
        req.params.id,
        req.body?.reason
      );
      return ApiResponse.success(
        res,
        cancelled,
        'Reservation cancelled and portions released back to surplus inventory.'
      );
    } catch (err) {
      next(err);
    }
  }

  async getById(req, res, next) {
    try {
      const reservation = await reservationService.getReservationById(req.params.id, req.user);
      return ApiResponse.success(res, reservation, 'Reservation details retrieved');
    } catch (err) {
      next(err);
    }
  }

  async getMy(req, res, next) {
    try {
      const list = await reservationService.getMyReservations(req.user);
      return ApiResponse.success(res, list, 'My reservations retrieved');
    } catch (err) {
      next(err);
    }
  }

  async getProviderReservations(req, res, next) {
    try {
      const list = await reservationService.getProviderReservations(req.user);
      return ApiResponse.success(res, list, 'Provider incoming reservations retrieved');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ReservationController();
