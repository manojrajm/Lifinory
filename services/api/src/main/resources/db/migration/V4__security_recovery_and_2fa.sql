-- ==============================================================================
-- Lifnory Database Migration: V4__security_recovery_and_2fa.sql
-- Module: Profile Avatar, SMTP Recovery OTP, Sovereign Recovery Key, 2FA & Sessions
-- ==============================================================================

-- 1. Extend users table for Profile Avatar, TOTP 2FA, and Sovereign Recovery Key
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_object_key TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_updated_at TIMESTAMPTZ;

ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret_encrypted TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_totp_secret_encrypted TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_totp_step_used BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled_at TIMESTAMPTZ;

ALTER TABLE users ADD COLUMN IF NOT EXISTS recovery_key_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS recovery_key_hint VARCHAR(8);
ALTER TABLE users ADD COLUMN IF NOT EXISTS recovery_key_created_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_updated_at TIMESTAMPTZ;

-- 2. Single-use MFA Backup Recovery Codes (BCrypt hashed at rest)
CREATE TABLE IF NOT EXISTS mfa_backup_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_mfa_backup_codes_user_unused
    ON mfa_backup_codes(user_id)
    WHERE used_at IS NULL;

-- 3. Strengthen password_reset_tokens with attempt lockout counters
ALTER TABLE password_reset_tokens ADD COLUMN IF NOT EXISTS attempt_count INT NOT NULL DEFAULT 0;
ALTER TABLE password_reset_tokens ADD COLUMN IF NOT EXISTS max_attempts INT NOT NULL DEFAULT 5;

-- 4. Normalize user_sessions ip_address to VARCHAR(64) for clean JPA mapping & device labels
ALTER TABLE user_sessions ALTER COLUMN ip_address TYPE VARCHAR(64) USING ip_address::text;
ALTER TABLE user_sessions ADD COLUMN IF NOT EXISTS device_name VARCHAR(120);
