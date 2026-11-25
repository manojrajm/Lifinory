-- ==============================================================================
-- Lifnory Database Migration: V1__init_auth_and_vault_schema.sql
-- Module: Identity, Authentication & Personal Vault Core
-- ==============================================================================

-- 1. Ensure cryptographic functions extension is enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 2. USERS TABLE
-- Core identity entity representing registered vault owners
-- ------------------------------------------------------------------------------
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(320) NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    phone_e164 VARCHAR(20),
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING_VERIFICATION'
        CHECK (status IN ('PENDING_VERIFICATION', 'ACTIVE', 'LOCKED', 'DISABLED')),
    email_verified_at TIMESTAMPTZ,
    mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

-- Case-insensitive Unique Index for active users (Soft-delete aware)
-- Prevents duplicate accounts with different casings (e.g., User@email.com vs user@email.com)
CREATE UNIQUE INDEX uq_users_email_active ON users (lower(email))
    WHERE deleted_at IS NULL;

-- ------------------------------------------------------------------------------
-- 3. VAULTS TABLE
-- The root container for a user's encrypted assets and documents.
-- Enforces a 1:1 relationship with the user (one personal vault per user).
-- ------------------------------------------------------------------------------
CREATE TABLE vaults (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    name VARCHAR(120) NOT NULL DEFAULT 'My Lifnory Vault',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'LOCKED', 'CLOSED')),
    encryption_mode VARCHAR(24) NOT NULL DEFAULT 'SERVER_ENCRYPTED'
        CHECK (encryption_mode IN ('SERVER_ENCRYPTED', 'CLIENT_SIDE_E2EE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_vaults_owner UNIQUE(owner_user_id)
);

-- Index for instant lookup of a user's vault by owner ID
CREATE INDEX ix_vaults_owner ON vaults(owner_user_id);

-- ------------------------------------------------------------------------------
-- 4. USER SESSIONS TABLE
-- Tracks active user logins, device user-agents, IP addresses, and refresh tokens.
-- Enables remote session revocation (e.g., "Log out of all other devices").
-- ------------------------------------------------------------------------------
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash TEXT NOT NULL,
    ip_address INET,
    user_agent TEXT,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fast lookup of active, non-revoked sessions for a user
CREATE INDEX ix_sessions_user_active ON user_sessions(user_id)
    WHERE is_revoked IS FALSE;

-- ------------------------------------------------------------------------------
-- 5. EMAIL VERIFICATION TOKENS
-- One-time cryptographic verification tokens dispatched after registration.
-- Only the SHA-256 hash of the token is stored at rest.
-- ------------------------------------------------------------------------------
CREATE TABLE email_verification_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_email_tokens_lookup ON email_verification_tokens(token_hash)
    WHERE used_at IS NULL;

-- ------------------------------------------------------------------------------
-- 6. PASSWORD RESET TOKENS
-- Short-lived, high-entropy tokens for secure account recovery.
-- ------------------------------------------------------------------------------
CREATE TABLE password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_pw_reset_lookup ON password_reset_tokens(token_hash)
    WHERE used_at IS NULL;
