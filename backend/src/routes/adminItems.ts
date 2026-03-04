import { Router } from 'express';
import { z } from 'zod';
import { query, pool } from '../db';
import { logger } from '../utils/logger';
import { sanitizeText } from '../utils/sanitizer';
import { ITEM_COMPAT_COLUMNS } from '../models/ItemModel';
import { RequestHandler } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config';
import { AuthenticatedRequest } from '../types';

// Configure Cloudinary for deletion
cloudinary.config({
    cloud_name: config.CLOUDINARY_CLOUD_NAME,
    api_key: config.CLOUDINARY_API_KEY,
    api_secret: config.CLOUDINARY_API_SECRET,
    secure: true,
});

const router = Router();

// ─── ADMIN-005: Zod schema for admin PUT /api/admin/items/:id ─────────────────
//
// All fields are optional (partial update). Fields that ARE provided
// must meet strict constraints. .strict() prevents mass assignment —
// any unknown field causes a 400 validation error.
//
// Admin CAN set any past date to correct mistakes (no future-date refine here).
// Admin CAN set lat/lng to null to clear a location.
// Admin CANNOT bypass perimeter — coordinate range is still campus-checked.

const adminUpdateItemSchema = z.object({
    type: z.enum(['Lost', 'Found']).optional(),

    item: z.string()
        .min(2, 'Item name must be at least 2 characters')
        .max(200, 'Item name cannot exceed 200 characters')
        .transform(val => sanitizeText(val.trim()))
        .optional(),

    desc: z.string()
        .min(5, 'Description must be at least 5 characters')
        .max(2000, 'Description cannot exceed 2000 characters')
        .transform(val => sanitizeText(val.trim()))
        .optional(),

    status: z.enum(['Open', 'Resolved', 'Expired']).optional(),

    happened_at: z.string()
        .datetime({ message: 'Invalid datetime format — use ISO 8601 (e.g. 2024-11-01T10:00:00Z)' })
        // Admin can set past dates to correct mistakes; future dates are NOT allowed.
        .refine(val => new Date(val) <= new Date(), {
            message: 'Date cannot be set to the future',
        })
        .optional(),

    is_anonymous: z.boolean().optional(),

    // Nullable coords: null = clear the location, number = update it
    lat: z.number().min(-90).max(90).nullable().optional(),
    lng: z.number().min(-180).max(180).nullable().optional(),

}).strict(); // block any extra/unknown fields — prevents mass assignment

type AdminUpdateItemInput = z.infer<typeof adminUpdateItemSchema>;

/** Perimeter check — same logic as validate.ts to ensure consistency. */
function isWithinCampus(lat: number, lng: number): boolean {
    return (
        lat >= config.CAMPUS_MIN_LAT &&
        lat <= config.CAMPUS_MAX_LAT &&
        lng >= config.CAMPUS_MIN_LNG &&
        lng <= config.CAMPUS_MAX_LNG
    );
}

// ─── GET /api/admin/items (Paginated & Searchable) ────────────────────────────
//
// Fix ITEM-024: supports ?include_deleted=true and ?deleted_only=true
// Default (no param): only active (non-deleted) items — backwards compatible.

const getAdminItems: RequestHandler = async (req, res): Promise<void> => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const offset = (page - 1) * limit;

        const search = req.query.search as string;
        const type = req.query.type as string;
        const status = req.query.status as string;

        // Fix ITEM-024: soft-delete visibility control
        // GET /api/admin/items                   → active only (default, backwards-compat)
        // GET /api/admin/items?include_deleted=true → all items including deleted
        // GET /api/admin/items?deleted_only=true    → only soft-deleted items
        const includeDeleted = req.query.include_deleted === 'true';
        const deletedOnly = req.query.deleted_only === 'true';

        const conditions: string[] = [];
        const params: any[] = [];

        // Apply soft-delete filter
        if (deletedOnly) {
            conditions.push('deleted_at IS NOT NULL');
        } else if (!includeDeleted) {
            conditions.push('deleted_at IS NULL');
        }
        // includeDeleted=true → no deleted_at filter — all items returned

        if (search) {
            params.push(`%${search}%`);
            conditions.push(`(item ILIKE $${params.length} OR description ILIKE $${params.length} OR reporter_email ILIKE $${params.length})`);
        }

        if (type && type !== 'all') {
            params.push(type);
            conditions.push(`type = $${params.length}`);
        }

        if (status && status !== 'all') {
            params.push(status);
            conditions.push(`status = $${params.length}`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        // Get total count for pagination
        const countResult = await query<{ count: string }>(
            `SELECT COUNT(*) FROM items ${whereClause}`,
            params
        );
        const total = parseInt(countResult.rows[0]?.count || '0');

        // Get paginated data. Deleted items sorted to bottom for clarity.
        const dataResult = await query<Record<string, unknown>>(
            `SELECT ${ITEM_COMPAT_COLUMNS},
                    deleted_at,
                    (deleted_at IS NOT NULL) AS is_deleted
             FROM items i
             ${whereClause.replace(/item/g, 'i.item').replace(/description/g, 'i.description').replace(/reporter_email/g, 'i.reporter_email').replace(/type/g, 'i.type').replace(/status/g, 'i.status')}
             ORDER BY
               CASE WHEN i.deleted_at IS NOT NULL THEN 1 ELSE 0 END,
               i.row_seq DESC
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, limit, offset]
        );

        res.json({
            status: 'success',
            data: {
                items: dataResult.rows,
                total,
                // Echo back which filter mode is active — helps frontend render tabs correctly
                filter: deletedOnly ? 'deleted_only' : includeDeleted ? 'include_deleted' : 'active',
            }
        });
    } catch (err) {
        logger.error({ err }, '[AdminGetItems] Failed');
        res.status(500).json({ error: 'Failed to fetch items' });
    }
};

// ─── PUT /api/admin/items/:id ────────────────────────────────────────────────
//
// Fix ADMIN-005: full Zod validation added to this route.
// Previously accepted raw req.body with no type-checking or sanitization.

const updateAdminItem: RequestHandler = async (req, res): Promise<void> => {
    const { id } = req.params;

    // Validate request body against strict schema
    const parseResult = adminUpdateItemSchema.safeParse(req.body);
    if (!parseResult.success) {
        res.status(400).json({
            success: false,
            error: 'Validation failed',
            details: parseResult.error.flatten().fieldErrors,
        });
        return;
    }

    const data: AdminUpdateItemInput = parseResult.data;

    // Fix ADMIN-005 + PERIM-003 integration: campus perimeter check if coordinates provided
    // Allow explicitly null lat/lng (admin clearing location) without perimeter check.
    if (data.lat !== undefined && data.lng !== undefined) {
        if (data.lat !== null && data.lng !== null) {
            if (!isWithinCampus(data.lat, data.lng)) {
                res.status(400).json({
                    success: false,
                    error: 'Location outside LNMIIT campus perimeter',
                });
                return;
            }
        }
    }

    try {
        // In items table: desc is stored as `description` column
        const result = await query(
            `UPDATE items
             SET type        = COALESCE($1, type),
                 item        = COALESCE($2, item),
                 description = COALESCE($3, description),
                 status      = COALESCE($4, status),
                 happened_at = COALESCE($5, happened_at),
                 is_anonymous = COALESCE($6, is_anonymous),
                 lat         = CASE WHEN $7::boolean THEN $8::numeric ELSE lat END,
                 lng         = CASE WHEN $9::boolean THEN $10::numeric ELSE lng END
             WHERE id = $11 OR row_seq::text = $11
             RETURNING id`,
            [
                data.type ?? null,
                data.item ?? null,
                data.desc ?? null,
                data.status ?? null,
                data.happened_at ?? null,
                data.is_anonymous ?? null,
                // lat/lng: pass a sentinel boolean for "was this field explicitly sent?"
                data.lat !== undefined,  // $7 — lat was in the payload
                data.lat ?? null,        // $8 — value (may be null = clear)
                data.lng !== undefined,  // $9 — lng was in the payload
                data.lng ?? null,        // $10 — value (may be null = clear)
                id,                      // $11
            ]
        );

        if (result.rowCount === 0) {
            res.status(404).json({ error: 'Item not found' });
            return;
        }

        res.json({ status: 'success', message: 'Item updated successfully' });
    } catch (err) {
        logger.error({ err, id }, '[AdminUpdateItem] Failed');
        res.status(500).json({ error: 'Failed to update item' });
    }
};

// ─── DELETE /api/admin/items/:id ─────────────────────────────────────────────

const deleteAdminItem: RequestHandler = async (req, res): Promise<void> => {
    const { id } = req.params;

    try {
        // 1. Fetch item details (especially image_url) before deletion
        const itemResult = await query<{ image_url: string | null }>(
            'SELECT image_url FROM items WHERE id = $1 OR row_seq::text = $1',
            [id]
        );

        if (itemResult.rowCount === 0) {
            res.status(404).json({ error: 'Item not found' });
            return;
        }

        const imageUrl = itemResult.rows[0].image_url;

        // 2. Delete from Database
        await query(
            'DELETE FROM items WHERE id = $1 OR row_seq::text = $1',
            [id]
        );

        // 3. Cleanup Cloudinary if image exists
        if (imageUrl && imageUrl.includes('cloudinary.com')) {
            try {
                // Extract public_id from URL: /upload/(v.../)?folder/id.ext
                const parts = imageUrl.split('/');
                const uploadIndex = parts.indexOf('upload');
                if (uploadIndex !== -1) {
                    const publicIdWithExt = parts.slice(uploadIndex + 2).join('/'); // Skip 'upload' and 'v12345'
                    const publicId = publicIdWithExt.split('.')[0];

                    logger.info({ publicId }, '[AdminDelete] Cleaning up Cloudinary asset');
                    await cloudinary.uploader.destroy(publicId);
                }
            } catch (cloudErr) {
                logger.error({ cloudErr, imageUrl }, '[AdminDelete] Cloudinary cleanup failed — orphaned asset');
                // We don't fail the request here, as the DB record is already gone.
            }
        }

        res.json({ status: 'success', message: 'Item and associated assets deleted permanently' });
    } catch (err) {
        logger.error({ err, id }, '[AdminDeleteItem] Failed');
        res.status(500).json({ error: 'Failed to delete item' });
    }
};

// ─── POST /api/admin/items/:id/restore ───────────────────────────────────────
//
// Fix ITEM-024: once admins can SEE deleted items, they can also RESTORE them.
// This is the core value proposition of soft deletion vs permanent deletion.

const restoreAdminItem: RequestHandler = async (req: AuthenticatedRequest, res): Promise<void> => {
    const { id } = req.params;
    const user = req.user!;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const result = await client.query(
            `UPDATE items
             SET deleted_at = NULL
             WHERE (id = $1 OR row_seq::text = $1)
               AND deleted_at IS NOT NULL
             RETURNING id, item, deleted_at`,
            [id]
        );

        if (result.rowCount === 0) {
            await client.query('ROLLBACK');
            res.status(404).json({
                success: false,
                error: 'Item not found or is not currently deleted',
            });
            return;
        }

        // Audit: log the restore action
        await client.query(
            `INSERT INTO audit_log
             (action, table_name, record_id, old_value, new_value, performed_by)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
                'ITEM_RESTORED',
                'items',
                result.rows[0].id,
                JSON.stringify({ deleted_at: result.rows[0].deleted_at ?? 'unknown' }),
                JSON.stringify({ deleted_at: null }),
                user.uid,
            ]
        );

        await client.query('COMMIT');

        logger.info({ itemId: result.rows[0].id, admin: user.uid }, '[AdminRestore] Item restored');
        res.status(200).json({
            success: true,
            message: `Item "${result.rows[0].item}" restored successfully`,
            data: { id: result.rows[0].id },
        });
    } catch (err) {
        await client.query('ROLLBACK');
        logger.error({ err, id }, '[AdminRestoreItem] Failed');
        res.status(500).json({ error: 'Failed to restore item' });
    } finally {
        client.release();
    }
};

router.get('/', getAdminItems);
router.put('/:id', updateAdminItem);
router.delete('/:id', deleteAdminItem);
router.post('/:id/restore', restoreAdminItem);   // Fix ITEM-024

export default router;
