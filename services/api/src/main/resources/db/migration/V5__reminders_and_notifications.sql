-- ==============================================================================
-- Lifnory Database Migration: V5__reminders_and_notifications.sql
-- Module: Smart Expiry Intelligence & Custom Sovereign Reminders
-- ==============================================================================

CREATE TABLE IF NOT EXISTS vault_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vault_id UUID NOT NULL REFERENCES vaults(id) ON DELETE CASCADE,
    document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
    title VARCHAR(160) NOT NULL,
    notes TEXT,
    due_date DATE NOT NULL,
    alert_hour INT NOT NULL DEFAULT 9,
    alert_minute INT NOT NULL DEFAULT 0,
    recurrence VARCHAR(20) NOT NULL DEFAULT 'NONE'
        CHECK (recurrence IN ('NONE', 'MONTHLY', 'YEARLY')),
    lead_days_csv VARCHAR(40) NOT NULL DEFAULT '30,7,1,0',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'SNOOZED', 'COMPLETED')),
    snoozed_until DATE,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_vault_reminders_user_due
    ON vault_reminders(user_id, due_date)
    WHERE status <> 'COMPLETED';

CREATE TABLE IF NOT EXISTS document_reminder_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    snoozed_until DATE,
    lead_days_csv VARCHAR(40) NOT NULL DEFAULT '30,7,1,0',
    alert_hour INT NOT NULL DEFAULT 9,
    alert_minute INT NOT NULL DEFAULT 0,
    muted BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_doc_reminder_user_doc UNIQUE (user_id, document_id)
);
