/**
 * PlateShare - Food Reservation & State Transition Validation Schemas
 * 
 * DESIGN DECISION:
 * Strict Zod validation guarantees that all payload values (quantities, 6-digit codes)
 * conform to system invariants before reaching the service or database transaction layer.
 */

const { z } = require('zod');

// Schema for creating a partial or bulk food reservation
const createReservationSchema = z.object({
  body: z.object({
    listingId: z
      .string({ required_error: 'Listing ID is required' })
      .min(1, 'Listing ID cannot be empty'),
    quantity: z
      .number({ required_error: 'Quantity is required' })
      .int('Quantity must be an integer')
      .positive('Quantity must be at least 1')
  })
});

// Schema for confirming pickup using the 6-digit verification code
const confirmPickupSchema = z.object({
  body: z.object({
    pickupCode: z
      .string({ required_error: 'Pickup code is required' })
      .trim()
      .length(6, 'Pickup verification code must be exactly 6 digits')
      .regex(/^\d{6}$/, 'Pickup verification code must contain numbers only')
  })
});

// Schema for cancelling an active reservation
const cancelReservationSchema = z.object({
  body: z.object({
    reason: z.string().max(255).optional()
  })
});

// Parameter schema for reservation ID in URL
const reservationIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Reservation ID is required')
  })
});

module.exports = {
  createReservationSchema,
  confirmPickupSchema,
  cancelReservationSchema,
  reservationIdParamSchema
};
