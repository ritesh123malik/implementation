-- ============================================================================
-- Migration 004: Views — Legacy Compat + Analytics
-- Safe to re-run: uses CREATE OR REPLACE
-- ============================================================================

-- ── v_items_compat — NORMATIVE: API reads from this view, not items table ─────
--
-- Provides frontend backward compatibility:
--   1. rowIndex  → maps row_seq to the integer the frontend expects
--   2. desc      → reconstructs "Phone: XXX" suffix for renderFeed() parsing
--   3. image     → COALESCE(image_url, '') so value is never null
--   4. lat/lng   → cast to TEXT so value is never a numeric type
--
-- When frontend is patched to use a dedicated `phone` field and UUID-based
-- resolution, update the reconstruction logic HERE — not in the schema.

CREATE OR REPLACE VIEW v_items_compat AS
SELECT
    -- Legacy integer for frontend rowIndex
    i.row_seq                                               AS "rowIndex",

    -- Legacy desc with embedded Phone suffix (renderFeed splits on "Phone:")
    CASE
        WHEN i.phone IS NOT NULL
        THEN i.description || ' Phone: ' || i.phone
        ELSE i.description
    END                                                     AS "desc",

    -- Standard fields
    i.id,
    i.type,
    i.item,
    -- Redact email if is_anonymous is TRUE
    CASE 
        WHEN i.is_anonymous = TRUE THEN '[REDACTED]'
        ELSE i.reporter_email
    END                                                     AS email,
    COALESCE(i.image_url, '')                               AS image,   -- never null
    COALESCE(i.lat::TEXT,  '')                              AS lat,     -- always string
    COALESCE(i.lng::TEXT,  '')                              AS lng,     -- always string
    i.happened_at                                           AS date,
    i.status,
    i.is_anonymous,

    -- Internal fields (not serialized to frontend, used in route logic)
    i.id                                                    AS item_id,
    i.phone,
    i.reporter_uid,
    i.resolved_by_email,
    i.resolved_at,
    i.created_at,
    i.happened_at
FROM items i
WHERE i.deleted_at IS NULL;   -- deleted items never surface to any user query

COMMENT ON VIEW v_items_compat IS
    'NORMATIVE compatibility view. All user-facing item queries go through here. '
    'Exposes rowIndex (from row_seq) and reconstructs legacy desc+Phone suffix. '
    'Deprecate desc reconstruction here when frontend adds phone field to FeedItem.';

-- ── v_analytics_summary — Admin dashboard data ────────────────────────────────
CREATE OR REPLACE VIEW v_analytics_summary AS
SELECT
    COUNT(*) FILTER (WHERE status = 'Open'     AND deleted_at IS NULL)  AS open_count,
    COUNT(*) FILTER (WHERE status = 'Resolved' AND deleted_at IS NULL)  AS resolved_count,
    COUNT(*) FILTER (WHERE status = 'Expired'  AND deleted_at IS NULL)  AS expired_count,
    COUNT(*) FILTER (WHERE type  = 'Lost'      AND deleted_at IS NULL)  AS lost_count,
    COUNT(*) FILTER (WHERE type  = 'Found'     AND deleted_at IS NULL)  AS found_count,
    COUNT(*) FILTER (WHERE
        created_at >= NOW() - INTERVAL '7 days' AND deleted_at IS NULL
    )                                                                    AS last_7_days,
    COUNT(*) FILTER (WHERE
        created_at >= NOW() - INTERVAL '30 days' AND deleted_at IS NULL
    )                                                                    AS last_30_days,
    COUNT(*) FILTER (WHERE image_url IS NOT NULL AND deleted_at IS NULL) AS with_image_count,
    COUNT(*) FILTER (WHERE lat IS NOT NULL AND deleted_at IS NULL)       AS with_location_count,
    MAX(created_at)                                                       AS latest_report_at
FROM items;

COMMENT ON VIEW v_analytics_summary IS
    'Pre-aggregated stats for admin dashboard. Single-row result. '
    'Consider MATERIALIZED VIEW with scheduled refresh at 100k+ item rows.';

-- ── v_leaderboard — Top finders (mirrors client-side renderLeaderboard) ────────
DROP VIEW IF EXISTS v_leaderboard;
CREATE OR REPLACE VIEW v_leaderboard AS
SELECT
    i.reporter_email                                        AS email,
    split_part(i.reporter_email, '@', 1)                   AS display_name,
    COUNT(*) FILTER (WHERE i.status = 'Open')               AS reported_count,
    COUNT(*) FILTER (WHERE i.status = 'Resolved')           AS resolved_count,
    COUNT(*)                                               AS total_found
FROM items i
WHERE i.type = 'Found'
  AND i.deleted_at IS NULL
GROUP BY i.reporter_email
ORDER BY total_found DESC
LIMIT 10;

COMMENT ON VIEW v_leaderboard IS 'Top finders by Found report count. Mirrors renderLeaderboard() client logic.';

INSERT INTO schema_migrations (version) VALUES ('004_create_views')
    ON CONFLICT DO NOTHING;
