-- ==============================================================================
-- Lifnory Database Migration: V2__init_documents_and_categories_schema.sql
-- Module: Vault Categories, Documents, Document Versions & S3 Object References
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. VAULT CATEGORIES TABLE
-- Organizes documents within a user's vault (e.g. Identity, Insurance, Finance)
-- ------------------------------------------------------------------------------
CREATE TABLE vault_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vault_id UUID NOT NULL REFERENCES vaults(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    slug VARCHAR(90) NOT NULL,
    icon_key VARCHAR(60),
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(vault_id, slug)
);

CREATE INDEX ix_vault_categories_vault ON vault_categories(vault_id);

-- ------------------------------------------------------------------------------
-- 2. DOCUMENTS TABLE
-- Logical document metadata holding human-readable names, tags, types, and expiry
-- ------------------------------------------------------------------------------
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vault_id UUID NOT NULL REFERENCES vaults(id) ON DELETE CASCADE,
    category_id UUID REFERENCES vault_categories(id) ON DELETE SET NULL,
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    description TEXT,
    document_type VARCHAR(60),
    issue_date DATE,
    expiry_date DATE,
    current_version_id UUID,
    status VARCHAR(20) NOT NULL DEFAULT 'UPLOADING'
        CHECK (status IN ('UPLOADING', 'ACTIVE', 'ARCHIVED', 'DELETED', 'QUARANTINED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX ix_documents_vault_status ON documents(vault_id, status);
CREATE INDEX ix_documents_owner_expiry ON documents(owner_user_id, expiry_date)
    WHERE expiry_date IS NOT NULL AND deleted_at IS NULL;

-- ------------------------------------------------------------------------------
-- 3. DOCUMENT VERSIONS TABLE
-- Immutable physical binary references stored in private object storage (S3 / MinIO)
-- ------------------------------------------------------------------------------
CREATE TABLE document_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL CHECK (version_number > 0),
    object_key TEXT NOT NULL UNIQUE,
    original_filename TEXT,
    content_type VARCHAR(120),
    size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
    checksum_sha256 VARCHAR(64),
    encryption_algorithm VARCHAR(40) DEFAULT 'AES-256-GCM',
    encryption_metadata JSONB,
    upload_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (upload_status IN ('PENDING', 'UPLOADED', 'VERIFIED', 'FAILED')),
    uploaded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(document_id, version_number)
);

-- Link current version back to documents
ALTER TABLE documents
    ADD CONSTRAINT fk_documents_current_version
    FOREIGN KEY (current_version_id) REFERENCES document_versions(id) ON DELETE SET NULL;

-- ------------------------------------------------------------------------------
-- 4. TRIGGER: AUTO-PROVISION SYSTEM CATEGORIES ON VAULT CREATION
-- Automatically seeds 6 standard categories for every new personal vault
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION seed_default_vault_categories()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO vault_categories (vault_id, name, slug, icon_key, is_system)
    VALUES
        (NEW.id, 'Personal & Identity', 'identity', 'id-card', TRUE),
        (NEW.id, 'Insurance & Policies', 'insurance', 'shield-check', TRUE),
        (NEW.id, 'Finance & Taxes', 'finance', 'banknote', TRUE),
        (NEW.id, 'Property & Vehicles', 'property', 'home', TRUE),
        (NEW.id, 'Health & Medical', 'health', 'activity', TRUE),
        (NEW.id, 'Legal & Contracts', 'legal', 'file-text', TRUE)
    ON CONFLICT (vault_id, slug) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_vault_seed_categories
AFTER INSERT ON vaults
FOR EACH ROW
EXECUTE FUNCTION seed_default_vault_categories();

-- Seed categories for any vaults that already exist (such as ManojRaj's vault)
INSERT INTO vault_categories (vault_id, name, slug, icon_key, is_system)
SELECT id, 'Personal & Identity', 'identity', 'id-card', TRUE FROM vaults
ON CONFLICT (vault_id, slug) DO NOTHING;

INSERT INTO vault_categories (vault_id, name, slug, icon_key, is_system)
SELECT id, 'Insurance & Policies', 'insurance', 'shield-check', TRUE FROM vaults
ON CONFLICT (vault_id, slug) DO NOTHING;

INSERT INTO vault_categories (vault_id, name, slug, icon_key, is_system)
SELECT id, 'Finance & Taxes', 'finance', 'banknote', TRUE FROM vaults
ON CONFLICT (vault_id, slug) DO NOTHING;

INSERT INTO vault_categories (vault_id, name, slug, icon_key, is_system)
SELECT id, 'Property & Vehicles', 'property', 'home', TRUE FROM vaults
ON CONFLICT (vault_id, slug) DO NOTHING;

INSERT INTO vault_categories (vault_id, name, slug, icon_key, is_system)
SELECT id, 'Health & Medical', 'health', 'activity', TRUE FROM vaults
ON CONFLICT (vault_id, slug) DO NOTHING;

INSERT INTO vault_categories (vault_id, name, slug, icon_key, is_system)
SELECT id, 'Legal & Contracts', 'legal', 'file-text', TRUE FROM vaults
ON CONFLICT (vault_id, slug) DO NOTHING;
