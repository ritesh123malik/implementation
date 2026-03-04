-- migration 004_add_idempotency_key
-- Adds a unique idempotency key to prevent duplicate item reports at the DB level.

ALTER TABLE items ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_items_idempotency_key ON items (idempotency_key) WHERE status != 'Resolved';
-- Note: We allow the same item to be reported again if the previous one was resolved, 
-- but prevent duplicates for currently 'Open' items.
