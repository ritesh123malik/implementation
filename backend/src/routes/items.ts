import { Router, RequestHandler } from 'express';
import * as Sentry from '@sentry/node';
import { query } from '../db';
import { AuthenticatedRequest, FeedItem, ListResponse } from '../types';
import { validate, reportSchema, ReportBody } from '../middleware/validate';
import { enqueueEmail } from '../services/emailQueue';
import { enqueueOcr } from '../services/ocrQueue';
import { isValidCloudinaryUrl } from './upload';
import { withIdempotency } from '../middleware/idempotency';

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
  };
}

// ─── GET /api/items ───────────────────────────────────────────────────────────

const getItems: RequestHandler = async (req, res): Promise<void> => {
  try {
    const cursor = parseInt(req.query.cursor as string) || null;
    const limit = parseInt(req.query.limit as string) || 20;

    let result;
    if (cursor) {
      result = await query<Record<string, unknown>>(
        'SELECT * FROM v_items_compat WHERE "rowIndex" < $1 ORDER BY "rowIndex" DESC LIMIT $2',
        [cursor, limit + 1]
      );
    } else {
      result = await query<Record<string, unknown>>(
        'SELECT * FROM v_items_compat ORDER BY "rowIndex" DESC LIMIT $2',
        [null, limit + 1]
      );
    }

    const hasMore = result.rows.length > limit;
    const rows = hasMore ? result.rows.slice(0, limit) : result.rows;
    const data: FeedItem[] = rows.map(toFeedItem);
    const nextCursor = hasMore ? data[data.length - 1].rowIndex : null;

    const response: ListResponse = {
      status: 'success',
      data,
      pagination: {
        next_cursor: nextCursor,
        has_more: hasMore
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

  const lat = body.lat ?? null;
  const lng = body.lng ?? null;

  try {
    // INSERT into items table
    const insertResult = await query<{ id: string; row_seq: number }>(
      `INSERT INTO items (type, item, description, phone, reporter_email, reporter_uid, image_url, lat, lng, status, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Open', $10)
       RETURNING id, row_seq`,
      [body.type, body.item, description, phone, user.email, user.uid, rawImageUrl, lat, lng, idempotencyKey]
    );

    // Re-fetch via compat view so response shape is identical to GET /api/items
    const newRow = insertResult.rows[0];
    const viewResult = await query<Record<string, unknown>>(
      'SELECT * FROM v_items_compat WHERE "rowIndex" = $1',
      [newRow.row_seq]
    );

    // ── OCR: fire-and-forget — does NOT block the response ────────────────────
    // Enqueues an async job to extract text from an uploaded image.
    // If Redis or the worker is unavailable, enqueueOcr() silently no-ops.
    enqueueOcr(newRow.id, rawImageUrl);

    // Queue confirmation email (fire-and-forget — does not block response)
    const emailResult = await enqueueEmail('confirmation', {
      recipientEmail: user.email,
      itemName: body.item,
      itemType: body.type,
      description,
      reportDate: new Date().toLocaleDateString('en-IN', { dateStyle: 'long' }),
    });

    const response: {
      result: string;
      data: FeedItem | null;
      meta?: { warnings: { code: string; message: string }[] };
    } = {
      result: 'success',
      data: viewResult.rows[0] ? toFeedItem(viewResult.rows[0]) : null,
    };


    if (!emailResult.success) {
      response.meta = {
        warnings: [
          {
            code: 'EMAIL_ENQUEUE_FAILED',
            message: 'Report created, but confirmation email could not be queued. Please check your history in 5 minutes.',
          },
        ],
      };
    }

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

export default router;
