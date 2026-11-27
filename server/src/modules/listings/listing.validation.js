/**
 * PlateShare - Food Listing Validation Schemas
 * 
 * DESIGN DECISIONS:
 * 1. Reject past dates:
 *    Food rescue requires strict food safety. An expiration time in the past is
 *    immediately caught by Zod with an explicit message.
 * 2. Pricing Mode Constraint:
 *    If pricingMode is DISCOUNTED, the price must be strictly greater than 0.
 *    If FREE, price is automatically normalized to 0.
 */

const { z } = require('zod');

const createListingSchema = z.object({
  body: z
    .object({
      title: z.string().min(3, 'Title must be at least 3 characters long').trim(),
      description: z.string().optional(),
      foodType: z.string().min(2, 'Food type is required (e.g., Cooked Meals, Bakery, Groceries)'),
      dietaryType: z.enum([
        'VEGETARIAN',
        'VEGAN',
        'NON_VEGETARIAN',
        'HALAL',
        'KOSHER',
        'ANY'
      ]).default('VEGETARIAN'),
      quantity: z
        .string()
        .or(z.number())
        .transform((val) => parseInt(val, 10))
        .refine((val) => val >= 1, 'Quantity must be at least 1 portion/unit'),
      unit: z.string().default('portions'),
      exactAddress: z.string().min(5, 'Exact address is required for pickup handover'),
      approximateArea: z.string().min(3, 'Approximate area is required for public discovery'),
      latitude: z
        .string()
        .or(z.number())
        .transform((val) => parseFloat(val))
        .refine((val) => val >= -90 && val <= 90, 'Valid latitude (-90 to 90) required'),
      longitude: z
        .string()
        .or(z.number())
        .transform((val) => parseFloat(val))
        .refine((val) => val >= -180 && val <= 180, 'Valid longitude (-180 to 180) required'),
      cookedTime: z.string().datetime({ offset: true }).optional().or(z.string().optional()),
      expiresAt: z
        .string()
        .refine((val) => !isNaN(Date.parse(val)), 'Invalid date format')
        .refine(
          (val) => new Date(val).getTime() > Date.now(),
          'Use-by time must be in the future'
        ),
      pricingMode: z.enum(['FREE', 'DISCOUNTED']).default('FREE'),
      price: z
        .string()
        .or(z.number())
        .default(0)
        .transform((val) => parseFloat(val)),
      perishableInstructions: z.string().optional()
    })
    .refine(
      (data) => {
        if (data.pricingMode === 'DISCOUNTED') {
          return data.price > 0;
        }
        return true;
      },
      {
        message: 'A discounted listing requires a price greater than 0',
        path: ['price']
      }
    )
});

const updateListingSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Listing ID parameter is required')
  }),
  body: z
    .object({
      title: z.string().min(3).optional(),
      description: z.string().optional(),
      foodType: z.string().optional(),
      dietaryType: z.enum([
        'VEGETARIAN',
        'VEGAN',
        'NON_VEGETARIAN',
        'HALAL',
        'KOSHER',
        'ANY'
      ]).optional(),
      quantity: z
        .string()
        .or(z.number())
        .transform((val) => parseInt(val, 10))
        .refine((val) => val >= 1)
        .optional(),
      unit: z.string().optional(),
      exactAddress: z.string().min(5).optional(),
      approximateArea: z.string().min(3).optional(),
      latitude: z
        .string()
        .or(z.number())
        .transform((val) => parseFloat(val))
        .optional(),
      longitude: z
        .string()
        .or(z.number())
        .transform((val) => parseFloat(val))
        .optional(),
      expiresAt: z
        .string()
        .refine(
          (val) => new Date(val).getTime() > Date.now(),
          'Use-by time must be in the future'
        )
        .optional(),
      pricingMode: z.enum(['FREE', 'DISCOUNTED']).optional(),
      price: z
        .string()
        .or(z.number())
        .transform((val) => parseFloat(val))
        .optional(),
      perishableInstructions: z.string().optional()
    })
    .refine(
      (data) => {
        if (data.pricingMode === 'DISCOUNTED' && data.price !== undefined) {
          return data.price > 0;
        }
        return true;
      },
      {
        message: 'A discounted listing requires a price greater than 0',
        path: ['price']
      }
    )
});

const listingIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Listing ID parameter is required')
  })
});

const searchNearbySchema = z.object({
  query: z.object({
    lat: z
      .string()
      .or(z.number())
      .default('12.9716')
      .transform((val) => parseFloat(val))
      .refine((val) => val >= -90 && val <= 90, 'Valid latitude (-90 to 90) required'),
    lng: z
      .string()
      .or(z.number())
      .default('77.5946')
      .transform((val) => parseFloat(val))
      .refine((val) => val >= -180 && val <= 180, 'Valid longitude (-180 to 180) required'),
    radius: z
      .string()
      .or(z.number())
      .default('10')
      .transform((val) => parseFloat(val))
      .refine((val) => val > 0 && val <= 100, 'Search radius must be between 0.5 and 100 km'),
    foodType: z.string().optional(),
    dietaryType: z.string().optional(),
    pricingMode: z.enum(['FREE', 'DISCOUNTED', 'ALL']).default('ALL'),
    maxPrice: z
      .string()
      .or(z.number())
      .optional()
      .transform((val) => (val !== undefined ? parseFloat(val) : undefined)),
    page: z
      .string()
      .or(z.number())
      .default('1')
      .transform((val) => Math.max(1, parseInt(val, 10))),
    limit: z
      .string()
      .or(z.number())
      .default('20')
      .transform((val) => Math.min(50, Math.max(1, parseInt(val, 10))))
  })
});

module.exports = {
  createListingSchema,
  updateListingSchema,
  listingIdParamSchema,
  searchNearbySchema
};
