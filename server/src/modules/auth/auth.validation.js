/**
 * PlateShare - Authentication Validation Schemas
 * 
 * DESIGN DECISION:
 * Strict validation with Zod ensures:
 * 1. Password complexity (minimum 8 characters with at least one letter and one number)
 * 2. Proper email normalization
 * 3. Conditional profile validation: When registering as PROVIDER or NGO,
 *    organization details (legal name, address, coordinates) are required and validated upfront.
 */

const { z } = require('zod');

const registerSchema = z.object({
  body: z.object({
    email: z.string().email('Please enter a valid email address').trim().toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long')
      .regex(/[a-zA-Z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    fullName: z.string().min(2, 'Full name must be at least 2 characters long').trim(),
    phone: z.string().min(8, 'Phone number must be at least 8 digits').optional(),
    role: z.enum(['CONSUMER', 'PROVIDER', 'NGO'], {
      errorMap: () => ({ message: 'Role must be either CONSUMER, PROVIDER, or NGO' })
    }),

    // Optional organization fields (Required conditionally for PROVIDER)
    organizationName: z.string().min(2).optional(),
    organizationType: z.string().min(2).optional(), // Restaurant, Hostel, Event Venue, Household
    fssaiOrLicenseNumber: z.string().optional(),
    addressText: z.string().min(5).optional(),
    approximateArea: z.string().min(3).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),

    // Optional organization fields (Required conditionally for NGO)
    registrationNumber: z.string().optional(),
    contactPerson: z.string().optional(),
    capacityPerRescue: z.number().int().positive().optional()
  }).refine((data) => {
    // If PROVIDER, verify mandatory provider profile fields
    if (data.role === 'PROVIDER') {
      return (
        data.organizationName &&
        data.organizationType &&
        data.addressText &&
        data.approximateArea &&
        data.latitude !== undefined &&
        data.longitude !== undefined
      );
    }
    // If NGO, verify mandatory NGO profile fields
    if (data.role === 'NGO') {
      return (
        data.organizationName &&
        data.registrationNumber &&
        data.addressText &&
        data.approximateArea &&
        data.latitude !== undefined &&
        data.longitude !== undefined
      );
    }
    return true;
  }, {
    message: 'Providers and NGOs must supply complete organization name, address, and GPS coordinates',
    path: ['organizationName']
  })
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Please enter a valid email address').trim().toLowerCase(),
    password: z.string().min(1, 'Password is required')
  })
});

module.exports = {
  registerSchema,
  loginSchema
};
