-- Migration 007: Add happened_at to items
-- Tracks when the item was actually lost or found, distinct from created_at.

ALTER TABLE items 
ADD COLUMN IF NOT EXISTS happened_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

COMMENT ON COLUMN items.happened_at IS 'When the item was actually lost or found, as reported by the user';

-- Update existing rows toHave happened_at = created_at for consistency
UPDATE items SET happened_at = created_at WHERE happened_at IS NULL;

INSERT INTO schema_migrations (version) VALUES ('007_add_happened_at_to_items')
    ON CONFLICT DO NOTHING;
