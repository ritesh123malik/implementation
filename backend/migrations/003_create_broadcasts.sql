-- ============================================================================
-- Migration 003: Broadcasts + Audit Log + Triggers
-- Safe to re-run: uses IF NOT EXISTS / CREATE OR REPLACE throughout
-- ============================================================================

-- ── broadcasts ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS broadcasts (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    subject          TEXT        NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 300),
    message          TEXT        NOT NULL CHECK (char_length(message) BETWEEN 1 AND 10000),
    sent_by_email    TEXT        NOT NULL REFERENCES users(email) ON DELETE RESTRICT,
    recipient_count  INTEGER     CHECK (recipient_count >= 0),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_broadcasts_sent_by ON broadcasts(sent_by_email);
CREATE INDEX IF NOT EXISTS idx_broadcasts_sent_at ON broadcasts(created_at DESC);

COMMENT ON TABLE broadcasts IS 'Admin email blast audit log. One row per broadcast sent.';

-- ── audit_log ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_log (
    id          BIGSERIAL   PRIMARY KEY,
    table_name  TEXT        NOT NULL,
    row_id      UUID        NOT NULL,
    action      TEXT        NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
    old_data    JSONB,                  -- NULL on INSERT
    new_data    JSONB,                  -- NULL on DELETE
    actor_email TEXT,
    actor_ip    INET,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_row   ON audit_log(table_name, row_id);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_log(actor_email) WHERE actor_email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_time  ON audit_log(created_at DESC);

COMMENT ON TABLE audit_log IS 'Immutable append-only audit trail. Never update or delete rows.';

-- ── Audit trigger function ────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION fn_audit_items() RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_log (table_name, row_id, action, old_data, new_data)
    VALUES (
        'items',
        COALESCE(NEW.id, OLD.id),
        TG_OP,
        CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END,
        CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop and recreate trigger so this migration is idempotent
DROP TRIGGER IF EXISTS trg_audit_items ON items;

CREATE TRIGGER trg_audit_items
    AFTER INSERT OR UPDATE OR DELETE ON items
    FOR EACH ROW EXECUTE FUNCTION fn_audit_items();

INSERT INTO schema_migrations (version) VALUES ('003_create_broadcasts_audit')
    ON CONFLICT DO NOTHING;
