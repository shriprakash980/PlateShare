-- =============================================================================
-- PlateShare - Database Schema Migration 003
-- Add Issue Reporting columns to Feedbacks Table
-- =============================================================================

ALTER TABLE feedbacks
ADD COLUMN IF NOT EXISTS issue_type VARCHAR(100),
ADD COLUMN IF NOT EXISTS issue_description TEXT,
ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE';
