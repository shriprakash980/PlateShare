/**
 * PlateShare - Comprehensive Development & Viva Demonstration Seed Script
 * 
 * DESIGN DECISION:
 * Viva examiners expect to test user login, role differentiation, spatial discovery,
 * and admin verification immediately without having to manually register 10 accounts.
 * This seed script populates test users across all four roles, complete with bcrypt-hashed
 * passwords and PostGIS spatial coordinates (Bangalore tech-corridor sample data).
 */

const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const logger = require('../utils/logger');

const seedDatabase = async () => {
  const client = await pool.connect();
  try {
    logger.info('Starting database seeding...');
    await client.query('BEGIN');

    // Default password for all seed accounts
    const passwordHash = await bcrypt.hash('PlateShare@123', 10);

    // 1. Insert Admin User
    const adminRes = await client.query(
      `
      INSERT INTO users (email, password_hash, role, full_name, phone)
      VALUES ($1, $2, 'ADMIN', $3, $4)
      ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
      RETURNING id;
      `,
      ['admin@plateshare.org', passwordHash, 'System Administrator', '+919876543210']
    );
    const adminId = adminRes.rows[0].id;

    // 2. Insert Verified Provider User & Profile
    const providerRes = await client.query(
      `
      INSERT INTO users (email, password_hash, role, full_name, phone)
      VALUES ($1, $2, 'PROVIDER', $3, $4)
      ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
      RETURNING id;
      `,
      ['provider@greenbites.com', passwordHash, 'Chef Ananya (Green Bites)', '+919876543211']
    );
    const providerId = providerRes.rows[0].id;

    // Note: ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
    // PostGIS order is (X, Y) -> (Longitude, Latitude)!
    await client.query(
      `
      INSERT INTO provider_profiles (
        user_id, organization_name, organization_type, fssai_or_license_number,
        address_text, approximate_area, location, verification_status, verified_at
      )
      VALUES (
        $1, 'Green Bites Restaurant', 'Restaurant', 'FSSAI-112233445566',
        '124 100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038',
        'Indiranagar, Bengaluru',
        ST_SetSRID(ST_MakePoint(77.6412, 12.9784), 4326),
        'VERIFIED', NOW()
      )
      ON CONFLICT (user_id) DO UPDATE SET
        verification_status = 'VERIFIED';
      `,
      [providerId]
    );

    // 3. Insert Pending Provider (To demonstrate Admin Verification flow in Viva)
    const pendingProviderRes = await client.query(
      `
      INSERT INTO users (email, password_hash, role, full_name, phone)
      VALUES ($1, $2, 'PROVIDER', $3, $4)
      ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
      RETURNING id;
      `,
      ['pending@freshcrust.com', passwordHash, 'Vikram (Fresh Crust Bakery)', '+919876543212']
    );
    const pendingProviderId = pendingProviderRes.rows[0].id;

    await client.query(
      `
      INSERT INTO provider_profiles (
        user_id, organization_name, organization_type, fssai_or_license_number,
        address_text, approximate_area, location, verification_status
      )
      VALUES (
        $1, 'Fresh Crust Bakery', 'Bakery', 'FSSAI-998877665544',
        '88 Koramangala 4th Block, Bengaluru, Karnataka 560034',
        'Koramangala, Bengaluru',
        ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326),
        'PENDING'
      )
      ON CONFLICT (user_id) DO NOTHING;
      `,
      [pendingProviderId]
    );

    // 4. Insert Verified NGO User & Profile
    const ngoRes = await client.query(
      `
      INSERT INTO users (email, password_hash, role, full_name, phone)
      VALUES ($1, $2, 'NGO', $3, $4)
      ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
      RETURNING id;
      `,
      ['ngo@feedinghope.org', passwordHash, 'Feeding Hope Foundation', '+919876543213']
    );
    const ngoId = ngoRes.rows[0].id;

    await client.query(
      `
      INSERT INTO ngo_profiles (
        user_id, organization_name, registration_number, contact_person,
        address_text, approximate_area, location, capacity_per_rescue, verification_status, verified_at
      )
      VALUES (
        $1, 'Feeding Hope Foundation', 'NGO-DARPAN-KA/2021/00492', 'Suresh Kumar',
        'Plot 14, Domlur Layout, Bengaluru, Karnataka 560071',
        'Domlur, Bengaluru',
        ST_SetSRID(ST_MakePoint(77.6387, 12.9609), 4326),
        150, 'VERIFIED', NOW()
      )
      ON CONFLICT (user_id) DO UPDATE SET
        verification_status = 'VERIFIED';
      `,
      [ngoId]
    );

    // 5. Insert Regular Consumer User
    const consumerRes = await client.query(
      `
      INSERT INTO users (email, password_hash, role, full_name, phone)
      VALUES ($1, $2, 'CONSUMER', $3, $4)
      ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
      RETURNING id;
      `,
      ['consumer@gmail.com', passwordHash, 'Pooja Iyer', '+919876543214']
    );
    const consumerId = consumerRes.rows[0].id;

    // 6. Insert Sample Food Listings by Verified Provider
    const futureExpiry1 = new Date(Date.now() + 3 * 60 * 60 * 1000); // 3 hours from now (Urgent!)
    const futureExpiry2 = new Date(Date.now() + 8 * 60 * 60 * 1000); // 8 hours from now

    await client.query(
      `
      INSERT INTO food_listings (
        provider_id, title, description, food_type, dietary_type,
        quantity, available_quantity, unit, cooked_time, expires_at,
        exact_address, approximate_area, location, status, perishable_instructions
      )
      VALUES 
      (
        $1, 'Buffet Surplus - Paneer Butter Masala & Rotis',
        'High quality dinner buffet surplus prepared at 8 PM. Hot and packed in food-grade aluminum containers.',
        'Cooked Meals', 'VEGETARIAN', 25, 25, 'portions', NOW() - INTERVAL '2 hours',
        $2, 'Kitchen Backdoor, 124 100 Feet Road, Indiranagar', 'Indiranagar, Bengaluru',
        ST_SetSRID(ST_MakePoint(77.6412, 12.9784), 4326), 'AVAILABLE',
        'Reheat thoroughly before serving. Keep warm.'
      ),
      (
        $1, 'Assorted Fresh Multigrain Bread Loaves & Croissants',
        'Freshly baked morning goods, untouched and packed in sanitary bakery bags.',
        'Bakery', 'VEGETARIAN', 15, 15, 'boxes', NOW() - INTERVAL '6 hours',
        $3, 'Front Counter, 124 100 Feet Road, Indiranagar', 'Indiranagar, Bengaluru',
        ST_SetSRID(ST_MakePoint(77.6412, 12.9784), 4326), 'AVAILABLE',
        'Store in a cool dry place.'
      );
      `,
      [providerId, futureExpiry1, futureExpiry2]
    );

    await client.query('COMMIT');
    logger.info('Database seeded successfully with initial users, profiles, and listings.');
    logger.info('Sample Credentials for Viva Demo:');
    logger.info('Admin:    admin@plateshare.org      / PlateShare@123');
    logger.info('Provider: provider@greenbites.com   / PlateShare@123');
    logger.info('Pending:  pending@freshcrust.com    / PlateShare@123');
    logger.info('NGO:      ngo@feedinghope.org       / PlateShare@123');
    logger.info('Consumer: consumer@gmail.com        / PlateShare@123');
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('Seeding failed:', err);
    throw err;
  } finally {
    client.release();
  }
};

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = seedDatabase;
