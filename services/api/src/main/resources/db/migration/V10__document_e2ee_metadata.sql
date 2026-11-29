-- ==============================================================================
-- Lifnory Database Migration: V10__document_e2ee_metadata.sql
-- Module: Client-Side Zero-Knowledge Document Encryption Metadata
-- ==============================================================================

ALTER TABLE document_versions
    ADD COLUMN IF NOT EXISTS is_encrypted BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS client_encryption_algo VARCHAR(40),
    ADD COLUMN IF NOT EXISTS wrapped_dek TEXT,
    ADD COLUMN IF NOT EXISTS iv_base64 VARCHAR(64),
    ADD COLUMN IF NOT EXISTS plaintext_size_bytes BIGINT;
