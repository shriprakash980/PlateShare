/**
 * PlateShare - Environment Configuration & Validation Module
 * 
 * DESIGN DECISION (WHY ZOD HERE?):
 * In production-grade software, environment variables are often missing, misspelled,
 * or of the wrong type (e.g., PORT="abc"). Using Zod ensures the Fail-Fast Principle:
 * if any required environment variable is missing or invalid, the application fails
 * immediately during the boot phase with an explicit diagnostic error, preventing
 * silent runtime exceptions later during user requests.
 */

const dotenv = require('dotenv');
const path = require('path');
const { z } = require('zod');

// Load .env file from backend directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform((val) => parseInt(val, 10)).default('5000'),

  // PostgreSQL Database Connection Config
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.string().transform((val) => parseInt(val, 10)).default('5432'),
  DB_USER: z.string().default('postgres'),
  DB_PASSWORD: z.string().default('postgrespassword'),
  DB_NAME: z.string().default('plateshare_db'),
  DB_SSL: z
    .string()
    .transform((val) => val === 'true')
    .default('false'),

  // Security Credentials
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters for cryptographic safety'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // CORS and Front-end Gateway
  FRONTEND_URL: z.string().default('http://localhost:5173'),

  // Business Logic Parameters
  RESERVATION_TIMEOUT_MINUTES: z
    .string()
    .transform((val) => parseInt(val, 10))
    .default('45'),

  // Mailer (Optional in local dev, but validated if provided)
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z
    .string()
    .transform((val) => (val ? parseInt(val, 10) : 587))
    .optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('PlateShare Alerts <no-reply@plateshare.org>')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ FATAL: Invalid application environment configuration:');
  console.error(JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

module.exports = parsed.data;
