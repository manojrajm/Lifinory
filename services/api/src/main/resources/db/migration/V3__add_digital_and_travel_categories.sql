-- ==============================================================================
-- Lifnory Database Migration: V3__add_digital_and_travel_categories.sql
-- Adds Digital & Passwords ('digital') and Travel & Visas ('travel') system
-- categories so all 8 Vault Category artwork cards are backed in PostgreSQL.
-- ==============================================================================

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
        (NEW.id, 'Legal & Contracts', 'legal', 'file-text', TRUE),
        (NEW.id, 'Digital & Passwords', 'digital', 'key', TRUE),
        (NEW.id, 'Travel & Visas', 'travel', 'plane', TRUE)
    ON CONFLICT (vault_id, slug) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Backfill existing personal vaults idempotently
INSERT INTO vault_categories (vault_id, name, slug, icon_key, is_system)
SELECT id, 'Digital & Passwords', 'digital', 'key', TRUE FROM vaults
ON CONFLICT (vault_id, slug) DO NOTHING;

INSERT INTO vault_categories (vault_id, name, slug, icon_key, is_system)
SELECT id, 'Travel & Visas', 'travel', 'plane', TRUE FROM vaults
ON CONFLICT (vault_id, slug) DO NOTHING;
