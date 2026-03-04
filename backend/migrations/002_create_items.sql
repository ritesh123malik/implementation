-- ============================================================================
-- Migration 002: Items Table + item_tags + Legacy Sequence
-- Safe to re-run: uses IF NOT EXISTS throughout
-- ============================================================================

-- ── row_seq: stable integer sequence for legacy rowIndex compat ───────────────
CREATE SEQUENCE IF NOT EXISTS items_row_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    NO CYCLE;

-- ── items ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS items (
    -- Identity
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    row_seq         BIGINT      NOT NULL UNIQUE DEFAULT nextval('items_row_seq'),

    -- Core report fields
    type            TEXT        NOT NULL CHECK (type IN ('Lost', 'Found')),
    item            TEXT        NOT NULL CHECK (char_length(item) BETWEEN 2 AND 200),
    description     TEXT        NOT NULL CHECK (char_length(description) BETWEEN 5 AND 2000),
    phone           TEXT        CHECK (phone ~ '^\d{7,15}$'),  -- stored separately from description

    -- Reporter
    reporter_email  TEXT        NOT NULL REFERENCES users(email) ON DELETE RESTRICT,
    reporter_uid    TEXT        NOT NULL,

    -- Media & Location
    image_url       TEXT        CHECK (image_url IS NULL OR image_url LIKE 'https://%'),
    lat             NUMERIC(10, 7),
    lng             NUMERIC(10, 7),

    -- Status lifecycle
    status          TEXT        NOT NULL DEFAULT 'Open'
                                CHECK (status IN ('Open', 'Resolved', 'Expired')),
    resolved_by_email TEXT      REFERENCES users(email) ON DELETE SET NULL,
    resolved_at     TIMESTAMPTZ,

    -- Soft delete
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ             -- NULL = visible in feed
);

COMMENT ON TABLE  items      IS 'Lost and Found reports. row_seq exposes legacy rowIndex to frontend.';
COMMENT ON COLUMN items.row_seq     IS 'Stable integer sequence. Never reused. Maps to frontend rowIndex field.';
COMMENT ON COLUMN items.phone       IS 'Extracted from legacy "Phone: XXX" suffix in description.';
COMMENT ON COLUMN items.status      IS 'Open | Resolved | Expired (auto-TTL after 90 days).';
COMMENT ON COLUMN items.deleted_at  IS 'Soft delete. NULL = visible. Use v_items_compat view for all user-facing queries.';

-- ── Indexes ───────────────────────────────────────────────────────────────────

-- Primary feed query: active items sorted newest-first
CREATE INDEX IF NOT EXISTS idx_items_active_feed
    ON items(created_at DESC)
    WHERE status = 'Open' AND deleted_at IS NULL;

-- Legacy resolve: frontend sends rowIndex integer
CREATE UNIQUE INDEX IF NOT EXISTS idx_items_row_seq
    ON items(row_seq);

-- Type filter (Lost / Found toggle)
CREATE INDEX IF NOT EXISTS idx_items_type
    ON items(type)
    WHERE deleted_at IS NULL;

-- Reporter history (future "My Reports" feature)
CREATE INDEX IF NOT EXISTS idx_items_reporter
    ON items(reporter_email)
    WHERE deleted_at IS NULL;

-- Full-text keyword search
CREATE INDEX IF NOT EXISTS idx_items_fts
    ON items USING GIN (to_tsvector('english', item || ' ' || description))
    WHERE deleted_at IS NULL;

-- Trigram index for fuzzy match (sentinel "did you mean?" feature)
CREATE INDEX IF NOT EXISTS idx_items_item_trgm
    ON items USING GIN (item gin_trgm_ops)
    WHERE deleted_at IS NULL;

-- Heatmap location filter
CREATE INDEX IF NOT EXISTS idx_items_location
    ON items(lat, lng)
    WHERE lat IS NOT NULL AND lng IS NOT NULL AND deleted_at IS NULL;

-- ── item_tags ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS item_tags (
    item_id     UUID    NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    tag         TEXT    NOT NULL CHECK (char_length(tag) BETWEEN 1 AND 50),
    PRIMARY KEY (item_id, tag)
);

CREATE INDEX IF NOT EXISTS idx_item_tags_tag ON item_tags(tag);

COMMENT ON TABLE item_tags IS 'Normalized tags per item. Future: category filter UI.';

INSERT INTO schema_migrations (version) VALUES ('002_create_items')
    ON CONFLICT DO NOTHING;
