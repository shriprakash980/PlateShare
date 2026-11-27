/**
 * PlateShare - Feedback & Issue Reporting Validation Schemas
 */

const { z } = require('zod');

const createFeedbackSchema = z.object({
  body: z.object({
    reservationId: z
      .string({ required_error: 'Reservation ID is required' })
      .min(1, 'Reservation ID cannot be empty'),
    rating: z
      .number({ required_error: 'Rating is required' })
      .int('Rating must be an integer')
      .min(1, 'Rating must be between 1 and 5')
      .max(5, 'Rating must be between 1 and 5'),
    comment: z.string().max(1000, 'Comment cannot exceed 1000 characters').optional(),
    issueType: z
      .enum([
        'NONE',
        'FOOD_QUALITY',
        'PACKAGING',
        'HYGIENE',
        'INCORRECT_QUANTITY',
        'PROVIDER_UNAVAILABLE',
        'OTHER'
      ])
      .default('NONE'),
    issueDescription: z
      .string()
      .max(1000, 'Issue description cannot exceed 1000 characters')
      .optional()
  })
});

const feedbackIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Feedback ID is required')
  })
});

module.exports = {
  createFeedbackSchema,
  feedbackIdParamSchema
};
