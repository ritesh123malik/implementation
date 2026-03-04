-- Migration 005: OCR Text Column
-- Adds ocr_text for storing extracted image text and updates views.

ALTER TABLE items ADD COLUMN IF NOT EXISTS ocr_text TEXT;

-- Update Full-Text Search index to include OCR text if present
CREATE INDEX IF NOT EXISTS idx_items_ocr_fts ON items USING GIN (to_tsvector('english', ocr_text)) WHERE deleted_at IS NULL;

-- Update the compat view to expose ocr_text
DROP VIEW IF EXISTS v_items_compat;
CREATE VIEW v_items_compat AS
SELECT
    i.row_seq                                               AS "rowIndex",
    CASE
        WHEN i.phone IS NOT NULL
        THEN i.description || ' Phone: ' || i.phone
        ELSE i.description
    END                                                     AS "desc",
    i.id,
    i.type,
    i.item,
    -- Redact email if is_anonymous is TRUE
    CASE 
        WHEN i.is_anonymous = TRUE THEN '[REDACTED]'
        ELSE i.reporter_email
    END                                                     AS email,
    COALESCE(i.image_url, '')                               AS image,
    COALESCE(i.lat::TEXT,  '')                              AS lat,
    COALESCE(i.lng::TEXT,  '')                              AS lng,
    i.created_at                                            AS date,
    i.status,
    i.ocr_text,                                             -- Added field
    i.id                                                    AS item_id,
    i.phone,
    i.reporter_uid,
    i.resolved_by_email,
    i.resolved_at
FROM items i
WHERE i.deleted_at IS NULL;

INSERT INTO schema_migrations (version) VALUES ('005_add_ocr_text')
    ON CONFLICT DO NOTHING;
