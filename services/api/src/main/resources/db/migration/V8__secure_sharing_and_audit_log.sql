-- ==============================================================================
-- Lifnory Database Migration: V8__secure_sharing_and_audit_log.sql
-- Module: Time-Limited Secure Document Sharing & Security Audit Activity Log
-- ==============================================================================

CREATE TABLE IF NOT EXISTS document_share_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vault_id UUID NOT NULL REFERENCES vaults(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    share_token VARCHAR(64) NOT NULL UNIQUE,
    recipient_label VARCHAR(160) NOT NULL,
    allow_download BOOLEAN NOT NULL DEFAULT FALSE,
    pin_hash VARCHAR(255),
    max_views INT CHECK (max_views IS NULL OR max_views >= 1),
    view_count INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'REVOKED', 'EXHAUSTED')),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    last_accessed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_document_share_links_owner
    ON document_share_links(owner_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_document_share_links_token
    ON document_share_links(share_token);

CREATE TABLE IF NOT EXISTS security_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(30) NOT NULL
        CHECK (category IN ('AUTH', 'VAULT', 'SHARE', 'CIRCLE', 'SECURITY')),
    action VARCHAR(80) NOT NULL,
    summary TEXT NOT NULL,
    actor_label VARCHAR(160),
    resource_id UUID,
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_security_audit_logs_user_created
    ON security_audit_logs(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_security_audit_logs_user_category
    ON security_audit_logs(user_id, category, created_at DESC);
