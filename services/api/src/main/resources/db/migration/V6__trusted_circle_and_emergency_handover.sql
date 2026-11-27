-- ==============================================================================
-- Lifnory Database Migration: V6__trusted_circle_and_emergency_handover.sql
-- Module: Trusted Circle Nominees & Dead-Man's Delay Emergency Handover Protocol
-- ==============================================================================

CREATE TABLE IF NOT EXISTS trusted_nominees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    owner_vault_id UUID NOT NULL REFERENCES vaults(id) ON DELETE CASCADE,
    nominee_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    nominee_email VARCHAR(320) NOT NULL,
    nominee_name VARCHAR(160) NOT NULL,
    relationship VARCHAR(60) NOT NULL,
    allowed_category_ids_csv TEXT NOT NULL,
    delay_hours INT NOT NULL DEFAULT 48 CHECK (delay_hours IN (24, 48, 72)),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'VERIFIED', 'REVOKED')),
    invite_token VARCHAR(64) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_trusted_nominees_owner
    ON trusted_nominees(owner_user_id)
    WHERE status <> 'REVOKED';

CREATE INDEX IF NOT EXISTS ix_trusted_nominees_nominee_email
    ON trusted_nominees(lower(nominee_email))
    WHERE status <> 'REVOKED';

CREATE TABLE IF NOT EXISTS emergency_handover_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nominee_link_id UUID NOT NULL REFERENCES trusted_nominees(id) ON DELETE CASCADE,
    requested_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'COUNTDOWN'
        CHECK (status IN ('COUNTDOWN', 'REJECTED', 'APPROVED', 'REVOKED')),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    release_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ,
    resolved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_handover_requests_owner_status
    ON emergency_handover_requests(owner_user_id, status);

CREATE INDEX IF NOT EXISTS ix_handover_requests_countdown_release
    ON emergency_handover_requests(release_at)
    WHERE status = 'COUNTDOWN';
