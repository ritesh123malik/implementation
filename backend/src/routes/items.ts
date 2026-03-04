import { Router, RequestHandler, Response } from 'express';
import * as Sentry from '@sentry/node';
import { query } from '../db';
import { AuthenticatedRequest, FeedItem, ListResponse, ClaimRow } from '../types';
import { validate, reportSchema, ReportBody, claimSchema, ClaimBody } from '../middleware/validate';
import { enqueueEmail } from '../services/emailQueue';
import { enqueueOcr } from '../services/ocrQueue';
import { isValidCloudinaryUrl } from './upload';
import { enqueueKarmaUpdate } from '../services/karmaQueue';
import { withIdempotency } from '../middleware/idempotency';
import { logger } from '../utils/logger';
import { ITEM_COMPAT_COLUMNS } from '../models/ItemModel';

const router = Router();

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Maps a row from v_items_compat to the exact FeedItem wire shape.
 * The view handles all legacy field reconstruction — this is a pure typed mapper.
 */
function toFeedItem(row: Record<string, unknown>): FeedItem {
  return {
    rowIndex: row['rowIndex'] as number,
    type: row['type'] as 'Lost' | 'Found',
    item: row['item'] as string,
    desc: row['desc'] as string,   // view reconstructs "Phone: XXX" suffix
    email: row['email'] as string,
    image: row['image'] as string,   // view COALESCEs to ''
    lat: row['lat'] as string,   // view casts to TEXT
    lng: row['lng'] as string,   // view casts to TEXT
    date: row['date'] instanceof Date
      ? (row['date'] as Date).toISOString()
      : String(row['date']),
    status: row['status'] as 'Open' | 'Resolved',
    is_anonymous: row['is_anonymous'] as boolean,
    created_at: row['created_at'] instanceof Date
      ? (row['created_at'] as Date).toISOString()
      : String(row['created_at']),
    happened_at: row['happened_at'] instanceof Date
      ? (row['happened_at'] as Date).toISOString()
      : String(row['happened_at']),
  };
}

// ─── GET /api/items ───────────────────────────────────────────────────────────

const getItems: RequestHandler = async (req, res): Promise<void> => {
  try {
    const search = req.query.search as string || null;
    const category = req.query.category as string || null;
    const statusParams = (req.query.status as string || 'Open').split(',').map(s => s.trim());
    const location = req.query.location as string || null;
    const dateFrom = req.query.date_from as string || null;
    const dateTo = req.query.date_to as string || null;
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const offset = (page - 1) * limit;

    const where: string[] = ['i.deleted_at IS NULL'];
    const params: any[] = [];

    if (search) {
      params.push(search);
      // Use both title and description for FTS
      where.push(`(to_tsvector('english', i.item || ' ' || i.description) @@ plainto_tsquery($${params.length}))`);
    }

    if (category) {
      params.push(category);
      // This assumes categories are mapped via ocr_text keywords or a future category field
      // For now, we'll search for it in tags or item/desc if category field doesn't exist
      // Since 'category' isn't a first-class column yet, we'll use keyword search
      where.push(`(i.item ILIKE $${params.length} OR i.description ILIKE $${params.length})`);
    }

    if (statusParams.length > 0 && !statusParams.includes('All')) {
      params.push(statusParams);
      where.push(`i.status = ANY($${params.length})`);
    }

    if (location) {
      params.push(`%${location}%`);
      where.push(`(COALESCE(i.lat::TEXT, '') ILIKE $${params.length} OR COALESCE(i.lng::TEXT, '') ILIKE $${params.length})`);
    }

    if (dateFrom) {
      params.push(dateFrom);
      where.push(`i.happened_at >= $${params.length}`);
    }

    if (dateTo) {
      params.push(dateTo);
      where.push(`i.happened_at <= $${params.length}`);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    // Get total count for pagination
    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) FROM items i ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    // Get paginated data
    const queryStr = `
      SELECT ${ITEM_COMPAT_COLUMNS}
      FROM items i
      ${whereClause}
      ORDER BY i.happened_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const result = await query<Record<string, unknown>>(
      queryStr,
      [...params, limit, offset]
    );

    const hasMore = offset + result.rows.length < total;
    const data: FeedItem[] = result.rows.map(toFeedItem);

    const response: ListResponse = {
      status: 'success',
      data,
      pagination: {
        has_more: hasMore,
        total,
        page,
        limit
      }
    };
    res.json(response);
  } catch (err) {
    console.error('[GET /api/items]', err);
    Sentry.captureException(err);
    res.status(500).json({ error: 'Failed to fetch items' });
  }
};

router.get('/', getItems);

// ─── POST /api/items — REPORT ─────────────────────────────────────────────────

const createItem: RequestHandler = async (req, res): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const body = req.body as ReportBody;
  const user = authReq.user;
  const idempotencyKey = (req as unknown as Request & { idempotencyKey?: string }).idempotencyKey;



  if (!user) {
    res.status(401).json({ error: 'Unauthenticated' });
    return;
  }

  // ── Image URL validation ───────────────────────────────────────────────────
  // Reject any image URL that isn't from our Cloudinary account.
  // Prevents external URL injection, hotlinking, tracking pixels, HTTP images.
  const rawImageUrl = body.image && body.image !== '' ? body.image : null;
  if (rawImageUrl && !isValidCloudinaryUrl(rawImageUrl)) {
    res.status(400).json({
      error: 'Invalid image URL — must be a Cloudinary-hosted image from this app.',
    });
    return;
  }

  // ── Field normalization ────────────────────────────────────────────────────
  // Extract "Phone: XXXXXXXXXX" from legacy desc format if present
  let description = body.desc;
  let phone: string | null = null;

  const phoneMatch = body.desc.match(/Phone:\s*(\d+)/i);
  if (phoneMatch) {
    phone = phoneMatch[1];
    description = body.desc.replace(/\s*Phone:\s*\d+/i, '').trim();
  }

  // Strip legacy [ANONYMOUS] tag if user still types it manually
  description = description.replace('[ANONYMOUS]', '').trim();

  const lat = body.lat ?? null;
  const lng = body.lng ?? null;

  try {
    // INSERT into items table
    const insertResult = await query<{ id: string; row_seq: number }>(
      `INSERT INTO items (type, item, description, phone, reporter_email, reporter_uid, image_url, lat, lng, status, idempotency_key, is_anonymous, happened_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Open', $10, $11, $12)
       RETURNING id, row_seq`,
      [body.type, body.item, description, phone, user.email, user.uid, rawImageUrl, lat, lng, idempotencyKey, body.is_anonymous, body.happened_at]
    );

    // Re-fetch via compat logic so response shape is identical to GET /api/items
    const newRow = insertResult.rows[0];
    const viewResult = await query<Record<string, unknown>>(
      `SELECT ${ITEM_COMPAT_COLUMNS} FROM items i WHERE i.row_seq = $1`,
      [newRow.row_seq]
    );

    // ── OCR: fire-and-forget — does NOT block the response ────────────────────
    enqueueOcr(newRow.id, rawImageUrl);

    // ── Karma: +2 points for reporting
    enqueueKarmaUpdate({
      type: 'REPORT_POSTED',
      itemId: newRow.id,
      userEmail: user.email,
      userUid: user.uid,
      points: 2
    });

    // ── Email: fire-and-forget — legacy code awaited this, causing hangs ───────
    enqueueEmail('confirmation', {
      recipientEmail: user.email,
      itemName: body.item,
      itemType: body.type,
      description,
      reportDate: new Date().toLocaleDateString('en-IN', { dateStyle: 'long' }),
    }).catch(err => {
      logger.error({ err: err.message }, 'Fire-and-forget email enqueue failed');
    });

    const response: {
      result: string;
      data: FeedItem | null;
    } = {
      result: 'success',
      data: viewResult.rows[0] ? toFeedItem(viewResult.rows[0]) : null,
    };




    res.status(201).json(response);
  } catch (err: unknown) {
    const error = err as Error & { code?: string };
    if (error.code === '23505') {

      res.status(409).json({ result: 'error', error: 'Duplicate report detected. Please wait a moment.' });
      return;
    }
    console.error('[POST /api/items]', err);
    Sentry.captureException(err);
    res.status(500).json({ result: 'error', message: 'Failed to create report' });
  }
};

router.post('/', withIdempotency('idem:report', 300), validate(reportSchema), createItem);

// ─── POST /api/items/:id/claims — SUBMIT_CLAIM ───────────────────────────────
router.post(
  '/:id/claims',
  validate(claimSchema),
  async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const body = req.body as ClaimBody;
    const user = req.user!;

    try {
      // 1. Verify item exists and is not resolved
      const itemResult = await query<{ reporter_email: string; status: string; item: string }>(
        'SELECT reporter_email, status, item FROM items WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );

      if (itemResult.rows.length === 0) {
        res.status(404).json({ error: 'Item not found' });
        return;
      }

      const item = itemResult.rows[0];

      if (item.status === 'Resolved') {
        res.status(400).json({ error: 'This item has already been resolved' });
        return;
      }

      if (item.reporter_email === user.email) {
        res.status(400).json({ error: 'You cannot claim your own item' });
        return;
      }

      // 2. INSERT claim
      const result = await query<ClaimRow>(
        `INSERT INTO claims (item_id, claimant_email, claimant_uid, message, proof_description)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [id, user.email, user.uid, body.message, body.proof_description || null]
      );

      enqueueEmail('claim_received', {
        recipientEmail: item.reporter_email,
        itemName: item.item,
        claimantEmail: user.email,
        message: body.message,
      }).catch(err => console.error('Email notification failed:', err));

      res.status(201).json({ status: 'success', data: result.rows[0] });
    } catch (err: any) {
      if (err.code === '23505') {
        res.status(409).json({ error: 'You have already submitted a claim for this item' });
        return;
      }
      console.error('[POST /api/items/:id/claims]', err);
      res.status(500).json({ error: 'Failed to submit claim' });
    }
  }
);

// ─── GET /api/items/:id/claims — LIST_CLAIMS ──────────────────────────────────
router.get(
  '/:id/claims',
  async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const user = req.user!;

    try {
      // Verify authorization: poster or admin
      const itemResult = await query<{ reporter_email: string }>(
        'SELECT reporter_email FROM items WHERE id = $1',
        [id]
      );

      if (itemResult.rows.length === 0) {
        res.status(404).json({ error: 'Item not found' });
        return;
      }

      if (itemResult.rows[0].reporter_email !== user.email && !user.is_admin) {
        res.status(403).json({ error: 'Unauthorized to view claims for this item' });
        return;
      }

      const result = await query<ClaimRow>(
        'SELECT * FROM claims WHERE item_id = $1 ORDER BY created_at DESC',
        [id]
      );

      res.json({ status: 'success', data: result.rows });
    } catch (err) {
      console.error('[GET /api/items/:id/claims]', err);
      res.status(500).json({ error: 'Failed to fetch claims' });
    }
  }
);

export default router;
