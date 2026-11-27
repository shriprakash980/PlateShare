-- =============================================================================
-- PlateShare - Database Schema Migration 001
-- PostgreSQL 16 + PostGIS Spatial Schema
-- 
-- VIVA DEFENSE RATIONALE:
-- 1. Why UUIDs?
--    Sequential integer IDs (1, 2, 3) expose business volume to competitors,
--    are susceptible to enumeration attacks (e.g. /api/listings/452), and complicate
--    distributed database sharding. UUIDv4 is non-enumerable and collision-proof.
--
-- 2. Why PostGIS GEOMETRY(Point, 4326) and GiST Index?
--    Standard relational databases use B-Tree indexes which only work on 1D ordered data.
--    Finding locations within X kilometers requires calculating Euclidean/Spherical distances
--    across all rows (O(N) table scan).
--    PostGIS GiST (Generalized Search Tree) indexes 2D bounding boxes hierarchically (R-Tree),
--    allowing O(log N) proximity searches (e.g. ST_DWithin) across millions of coordinates.
--    SRID 4326 represents the WGS 84 spatial reference system used worldwide by GPS and OpenStreetMap.
--
-- 3. Why Row Locking & Strict Constraints?
--    CHECK constraints at the DB level (e.g. quantity >= 1, available_quantity >= 0)
--    prevent invalid data even if an application bug bypasses API validation.
-- =============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- -----------------------------------------------------------------------------
-- ENUM TYPES
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('PROVIDER', 'CONSUMER', 'NGO', 'ADMIN');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE listing_status AS ENUM (
    'AVAILABLE',   -- Active, open for reservation
    'RESERVED',    -- Fully reserved, awaiting pickup
    'PICKED_UP',   -- Code confirmed, food collected
    'COMPLETED',   -- Rescue finalized, impact logged
    'EXPIRED',     -- Use-by timestamp passed without pickup
    'CANCELLED'    -- Withdrawn by provider
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE reservation_status AS ENUM (
    'ACTIVE',      -- Held pending pickup confirmation
    'COMPLETED',   -- Picked up successfully
    'CANCELLED',   -- Cancelled by user/provider
    'EXPIRED'      -- No-show after hold timeout
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE notification_type AS ENUM (
    'RESERVATION_CREATED',
    'RESERVATION_CONFIRMED',
    'RESERVATION_CANCELLED',
    'LISTING_EXPIRED',
    'ORG_VERIFIED',
    'ORG_REJECTED',
    'SYSTEM'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE dietary_type AS ENUM (
    'VEGETARIAN',
    'VEGAN',
    'NON_VEGETARIAN',
    'HALAL',
    'KOSHER',
    'ANY'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- -----------------------------------------------------------------------------
-- 1. USERS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role user_role NOT NULL DEFAULT 'CONSUMER',
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. PROVIDER PROFILES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS provider_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_name VARCHAR(255) NOT NULL,
  organization_type VARCHAR(100) NOT NULL, -- Restaurant, Hostel, Event Venue, Household
  fssai_or_license_number VARCHAR(100),
  address_text TEXT NOT NULL,
  approximate_area VARCHAR(255) NOT NULL, -- Publicly visible approximate locality
  location GEOMETRY(Point, 4326) NOT NULL, -- Exact GPS coordinate
  verification_status verification_status NOT NULL DEFAULT 'PENDING',
  verification_notes TEXT,
  verified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. NGO PROFILES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ngo_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_name VARCHAR(255) NOT NULL,
  registration_number VARCHAR(100) NOT NULL, -- 80G / 12A / NGO Darpan ID
  contact_person VARCHAR(255),
  address_text TEXT NOT NULL,
  approximate_area VARCHAR(255) NOT NULL,
  location GEOMETRY(Point, 4326) NOT NULL,
  capacity_per_rescue INT NOT NULL DEFAULT 50 CHECK (capacity_per_rescue > 0),
  verification_status verification_status NOT NULL DEFAULT 'PENDING',
  verification_notes TEXT,
  verified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. FOOD LISTINGS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS food_listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  food_type VARCHAR(100) NOT NULL, -- Cooked Meals, Bakery, Groceries, Packaged
  dietary_type dietary_type NOT NULL DEFAULT 'VEGETARIAN',
  quantity INT NOT NULL CHECK (quantity >= 1),
  available_quantity INT NOT NULL CHECK (available_quantity >= 0 AND available_quantity <= quantity),
  unit VARCHAR(50) NOT NULL DEFAULT 'portions', -- portions, kg, boxes
  cooked_time TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  exact_address TEXT NOT NULL, -- Protected: Revealed only upon confirmed reservation
  approximate_area VARCHAR(255) NOT NULL, -- Publicly shown
  location GEOMETRY(Point, 4326) NOT NULL, -- Indexed via GiST for radial discovery
  status listing_status NOT NULL DEFAULT 'AVAILABLE',
  image_url VARCHAR(500),
  perishable_instructions TEXT,
  priority_score NUMERIC(10, 4) NOT NULL DEFAULT 0.0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. RESERVATIONS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID NOT NULL REFERENCES food_listings(id) ON DELETE CASCADE,
  consumer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quantity INT NOT NULL CHECK (quantity >= 1),
  pickup_code VARCHAR(10) NOT NULL, -- 6-digit confirmation code presented at pickup
  status reservation_status NOT NULL DEFAULT 'ACTIVE',
  held_until TIMESTAMP WITH TIME ZONE NOT NULL, -- Cron unlocks stock if no-show occurs
  completed_at TIMESTAMP WITH TIME ZONE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  cancel_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 6. IMPACT RECORDS TABLE (Created automatically upon verified pickup)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS impact_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reservation_id UUID UNIQUE NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES food_listings(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  meals_rescued INT NOT NULL CHECK (meals_rescued >= 1),
  food_weight_kg NUMERIC(10, 2) NOT NULL CHECK (food_weight_kg >= 0),
  co2_diverted_kg NUMERIC(10, 2) NOT NULL CHECK (co2_diverted_kg >= 0),
  recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 7. FEEDBACKS & REVIEWS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS feedbacks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reservation_id UUID UNIQUE NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 8. NOTIFICATIONS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type notification_type NOT NULL DEFAULT 'SYSTEM',
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- PERFORMANCE & GEOSPATIAL INDEXES (GiST & B-TREE)
-- -----------------------------------------------------------------------------
-- 1. Spatial GiST Indexes for rapid O(log N) proximity queries
CREATE INDEX IF NOT EXISTS idx_food_listings_location ON food_listings USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_provider_profiles_location ON provider_profiles USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_ngo_profiles_location ON ngo_profiles USING GIST (location);

-- 2. B-Tree Indexes for relational filtering and cron scanners
CREATE INDEX IF NOT EXISTS idx_food_listings_status ON food_listings (status);
CREATE INDEX IF NOT EXISTS idx_food_listings_expires_at ON food_listings (expires_at);
CREATE INDEX IF NOT EXISTS idx_food_listings_provider ON food_listings (provider_id);

CREATE INDEX IF NOT EXISTS idx_reservations_listing_id ON reservations (listing_id);
CREATE INDEX IF NOT EXISTS idx_reservations_consumer_id ON reservations (consumer_id);
CREATE INDEX IF NOT EXISTS idx_reservations_held_until ON reservations (held_until) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_reservations_pickup_code ON reservations (pickup_code);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications (user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_impact_records_provider ON impact_records (provider_id);
CREATE INDEX IF NOT EXISTS idx_impact_records_recipient ON impact_records (recipient_id);

-- -----------------------------------------------------------------------------
-- AUTOMATIC updated_at TIMESTAMP TRIGGER FUNCTION
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_provider_profiles_updated_at
  BEFORE UPDATE ON provider_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_ngo_profiles_updated_at
  BEFORE UPDATE ON ngo_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_food_listings_updated_at
  BEFORE UPDATE ON food_listings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TRIGGER trg_reservations_updated_at
  BEFORE UPDATE ON reservations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN null; END $$;
