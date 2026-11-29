-- ==============================================================================
-- Lifnory Database Migration: V9__user_push_tokens_and_notifications.sql
-- Module: Device Expo Push Tokens & In-App Circle Notification Inbox
-- ==============================================================================

CREATE TABLE IF NOT EXISTS user_push_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expo_push_token VARCHAR(255) NOT NULL UNIQUE,
    platform VARCHAR(20) NOT NULL DEFAULT 'android',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_user_push_tokens_user_id
    ON user_push_tokens(user_id);

CREATE TABLE IF NOT EXISTS app_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(160) NOT NULL,
    body TEXT NOT NULL,
    target_route VARCHAR(255),
    resource_id UUID,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_app_notifications_user_created
    ON app_notifications(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_app_notifications_user_unread
    ON app_notifications(user_id, is_read)
    WHERE is_read = FALSE;
