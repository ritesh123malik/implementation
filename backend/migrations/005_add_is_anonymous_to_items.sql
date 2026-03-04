-- Migration 005: Add is_anonymous to items table
ALTER TABLE items ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN NOT NULL DEFAULT FALSE;

-- Force metadata sync
INSERT INTO schema_migrations (version) VALUES ('005_add_is_anonymous')
    ON CONFLICT DO NOTHING;
