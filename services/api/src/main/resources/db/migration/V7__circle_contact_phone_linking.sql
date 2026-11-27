-- ==============================================================================
-- Lifnory Database Migration: V7__circle_contact_phone_linking.sql
-- Adds phone-based nominee linking & nullable email for phone-only contacts
-- ==============================================================================

ALTER TABLE trusted_nominees
    ALTER COLUMN nominee_email DROP NOT NULL;

ALTER TABLE trusted_nominees
    ADD COLUMN IF NOT EXISTS nominee_phone_e164 VARCHAR(20);

ALTER TABLE trusted_nominees
    DROP CONSTRAINT IF EXISTS chk_nominee_contact_present;

ALTER TABLE trusted_nominees
    ADD CONSTRAINT chk_nominee_contact_present
        CHECK (nominee_email IS NOT NULL OR nominee_phone_e164 IS NOT NULL);

CREATE INDEX IF NOT EXISTS ix_trusted_nominees_phone
    ON trusted_nominees(nominee_phone_e164)
    WHERE status <> 'REVOKED' AND nominee_phone_e164 IS NOT NULL;
