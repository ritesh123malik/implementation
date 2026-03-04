-- ============================================================================
-- Migration 007: Persistent Karma & Idempotency
-- ============================================================================

-- 1. Add karma score to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS karma INTEGER NOT NULL DEFAULT 0;

-- 2. Add idempotency flags to items
-- karma_awarded: tracks +10 karma for resolving the item
ALTER TABLE items ADD COLUMN IF NOT EXISTS karma_awarded BOOLEAN NOT NULL DEFAULT FALSE;
-- reporting_karma_awarded: tracks +2 karma for the initial post
ALTER TABLE items ADD COLUMN IF NOT EXISTS reporting_karma_awarded BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Optimization indexes
CREATE INDEX IF NOT EXISTS idx_users_karma ON users(karma DESC);
CREATE INDEX IF NOT EXISTS idx_items_karma_flags ON items(karma_awarded, reporting_karma_awarded) WHERE deleted_at IS NULL;

-- 4. Initial sync: Populate user karma from current counts (if any data exists)
-- This performs a one-time calculation to seed the new persistent column.
UPDATE users u
SET karma = (
    SELECT 
        (COUNT(i.id) FILTER (WHERE i.status = 'Resolved') * 10) + 
        (COUNT(i.id) * 2)
    FROM items i
    WHERE i.reporter_email = u.email AND i.deleted_at IS NULL
);

INSERT INTO schema_migrations (version) VALUES ('007_add_karma_persistence')
    ON CONFLICT DO NOTHING;
