-- ─── 011_fix_ocr_search_vector.sql ─────────────────────────────────────────────
-- Fix SRCH-007: OCR text was stored in items.ocr_text but NOT included in the
-- full-text search vector. This migration:
--   1. Recreates the tsvector trigger to include ocr_text at weight 'C'
--   2. Backfills the search_vector for all existing items that have ocr_text
-- 
-- Weight scheme:
--   'A' = item (title)      — highest priority — title matches rank highest
--   'B' = description       — medium priority
--   'C' = ocr_text          — lower priority — image content is supporting evidence
--
-- Safe to re-run (CREATE OR REPLACE, UPDATE is idempotent on vector rebuild).
-- ─────────────────────────────────────────────────────────────────────────────

-- Step 1: Drop and recreate the trigger function to include ocr_text in the vector
-- 
-- NOTE: If your codebase uses a different trigger function name, search for
-- CREATE TRIGGER ... ON items and replace the function name accordingly.
-- This migration uses the standard name from 002_create_items.sql.

CREATE OR REPLACE FUNCTION items_tsvector_update()
RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', COALESCE(NEW.item, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(NEW.ocr_text, '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 2: Re-attach the trigger to items (BEFORE INSERT OR UPDATE)
-- DROP IF EXISTS then re-CREATE to apply the new function definition safely
DROP TRIGGER IF EXISTS items_tsvector_trigger ON items;

CREATE TRIGGER items_tsvector_trigger
  BEFORE INSERT OR UPDATE OF item, description, ocr_text
  ON items
  FOR EACH ROW
  EXECUTE FUNCTION items_tsvector_update();

-- Step 3: Backfill search_vector for all existing items that already have
-- ocr_text populated, so they become immediately searchable by image content.
-- Items without ocr_text are also rebuilt (COALESCE(''): empty tsvector joins
-- correctly with the existing A+B content — no data loss).

UPDATE items
SET search_vector =
  setweight(to_tsvector('english', COALESCE(item, '')), 'A') ||
  setweight(to_tsvector('english', COALESCE(description, '')), 'B') ||
  setweight(to_tsvector('english', COALESCE(ocr_text, '')), 'C')
WHERE deleted_at IS NULL;

-- Step 4: Verification query (run manually after migration to confirm)
-- SELECT id, item,
--        search_vector @@ plainto_tsquery('english', 'your-ocr-keyword') AS found
-- FROM items
-- WHERE ocr_text IS NOT NULL AND ocr_text != ''
-- LIMIT 10;
