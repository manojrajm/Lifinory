-- ==============================================================================
-- Lifnory Database Initialization Script
-- Executed automatically on fresh PostgreSQL container startup
-- ==============================================================================

-- Enable cryptographic functions for UUID generation (gen_random_uuid())
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Set timezone default to UTC
SET timezone = 'UTC';

-- Log confirmation
DO $$
BEGIN
    RAISE NOTICE 'Lifnory database initialized with pgcrypto and UTC timezone.';
END $$;
