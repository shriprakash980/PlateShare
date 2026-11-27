/**
 * PlateShare - Admin Governance Validation Schemas
 */

const { z } = require('zod');

const verificationDecisionSchema = z.object({
  body: z.object({
    status: z.enum(['VERIFIED', 'REJECTED'], {
      required_error: 'Decision status must be either VERIFIED or REJECTED'
    }),
    notes: z.string().max(500, 'Notes cannot exceed 500 characters').optional()
  })
});

const orgParamSchema = z.object({
  params: z.object({
    type: z.enum(['provider', 'ngo', 'providers', 'ngos']),
    id: z.string().min(1, 'Organization ID is required')
  })
});

const moderateListingSchema = z.object({
  body: z.object({
    reason: z.string().max(500, 'Moderation reason cannot exceed 500 characters').optional()
  })
});

module.exports = {
  verificationDecisionSchema,
  orgParamSchema,
  moderateListingSchema
};
