/**
 * ItemModel.ts
 * 
 * Centralizes SQL logic for querying the `items` table while maintaining 
 * backward compatibility with the original frontend JSON formats.
 * 
 * Use this instead of the legacy `v_items_compat` view in new code.
 */

export const ITEM_COMPAT_COLUMNS = `
    i.row_seq                                               AS "rowIndex",
    i.type,
    i.item,
    CASE
        WHEN i.phone IS NOT NULL
        THEN i.description || ' Phone: ' || i.phone
        ELSE i.description
    END                                                     AS "desc",
    CASE 
        WHEN i.is_anonymous = TRUE THEN '[REDACTED]'
        ELSE i.reporter_email
    END                                                     AS email,
    COALESCE(i.image_url, '')                               AS image,
    COALESCE(i.lat::TEXT,  '')                              AS lat,
    COALESCE(i.lng::TEXT,  '')                              AS lng,
    i.happened_at                                           AS date,
    i.status,
    i.is_anonymous,
    i.id                                                    AS item_id,
    i.phone,
    i.reporter_uid,
    i.resolved_by_email,
    i.resolved_at,
    i.created_at,
    i.happened_at
`;

export const BASE_ITEM_QUERY = `
    SELECT ${ITEM_COMPAT_COLUMNS}
    FROM items i
    WHERE i.deleted_at IS NULL
`;
