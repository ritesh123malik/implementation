-- ============================================================================
-- Migration 001: Extensions & Users Table
-- Safe to re-run: uses IF NOT EXISTS throughout
-- ============================================================================

-- Required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";    -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pg_trgm;       -- trigram similarity indexes

-- ── schema_migrations tracking ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS schema_migrations (
    version     TEXT        PRIMARY KEY,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── users ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    email           TEXT        NOT NULL,
    firebase_uid    TEXT,
    display_name    TEXT,
    is_admin        BOOLEAN     NOT NULL DEFAULT FALSE,
    is_banned       BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at    TIMESTAMPTZ,
    deleted_at      TIMESTAMPTZ             -- NULL = active
);

-- Unique constraint on email (required for foreign keys and upserts)
ALTER TABLE users ADD CONSTRAINT unique_user_email UNIQUE (email);

CREATE INDEX IF NOT EXISTS idx_users_firebase_uid
    ON users(firebase_uid)
    WHERE firebase_uid IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_admins
    ON users(email)
    WHERE is_admin = TRUE AND deleted_at IS NULL;

COMMENT ON TABLE  users IS 'Campus portal users. Populated on first Google SSO login.';
COMMENT ON COLUMN users.firebase_uid IS 'Populated on first verified token.';
COMMENT ON COLUMN users.is_admin     IS 'Seeded from ADMIN_EMAILS env var via seedAdmins.ts.';
COMMENT ON COLUMN users.deleted_at   IS 'Soft delete. NULL = active.';

INSERT INTO schema_migrations (version) VALUES ('001_create_users')
    ON CONFLICT DO NOTHING;
