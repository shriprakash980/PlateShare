-- =============================================================================
-- PlateShare - Database Schema Migration 002
-- Add pricing modes (FREE vs DISCOUNTED) and monetary constraints
-- =============================================================================

DO $$ BEGIN
  CREATE TYPE pricing_mode AS ENUM ('FREE', 'DISCOUNTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE food_listings 
ADD COLUMN IF NOT EXISTS pricing_mode pricing_mode NOT NULL DEFAULT 'FREE',
ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (price >= 0);

-- Constraint: If pricing_mode is DISCOUNTED, price MUST be greater than 0
DO $$ BEGIN
  ALTER TABLE food_listings 
  ADD CONSTRAINT chk_discounted_price_positive 
  CHECK (
    (pricing_mode = 'FREE' AND price = 0) OR 
    (pricing_mode = 'DISCOUNTED' AND price > 0)
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
