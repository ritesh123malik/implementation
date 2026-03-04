import { Router, RequestHandler } from 'express';
import * as Sentry from '@sentry/node';
import { AuthenticatedRequest, UserRow } from '../types';
import { requireAdmin } from '../middleware/adminGuard';
import { validate, broadcastSchema, BroadcastBody } from '../middleware/validate';
import { enqueueBroadcast } from '../services/emailQueue';

const router = Router();

// ─── POST /api/broadcast — BROADCAST (admin only) ─────────────────────────────
// broadcastLimiter is injected at the router level in index.ts.

import { withTransaction } from '../db';

const sendBroadcast: RequestHandler = async (req, res): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const body = req.body as BroadcastBody;
  const user = authReq.user;

  if (!user) {
    res.status(401).json({ error: 'Unauthenticated' });
    return;
  }

  try {
    const response = await withTransaction(async (client) => {

      // 1. Create initial audit record
      const auditRes = await client.query(
        `INSERT INTO broadcasts (subject, message, sent_by, recipient_count)
         VALUES ($1, $2, $3, 0)
         RETURNING id`,
        [body.subject, body.message, user.email]
      );
      const broadcastId = auditRes.rows[0].id;

      // 2. Enqueue bulk send in batches from DB
      let totalSent = 0;
      const warnings: string[] = [];
      const BATCH_SIZE = 1000;
      let offset = 0;
      let hasMoreUsers = true;

      while (hasMoreUsers) {
        // Query users using the client from the transaction to be consistent
        const usersResult = await client.query<Pick<UserRow, 'email'>>(
          `SELECT email FROM users
           WHERE deleted_at IS NULL AND is_banned = false
           ORDER BY created_at ASC
           LIMIT $1 OFFSET $2`,
          [BATCH_SIZE, offset]
        );

        const recipients = usersResult.rows.map((r) => r.email);
        if (recipients.length === 0) {
          hasMoreUsers = false;
          break;
        }

        const { recipientsQueued, warning } = await enqueueBroadcast(
          recipients,
          body.subject,
          body.message,
          user.email
        );

        totalSent += recipientsQueued;
        if (warning) warnings.push(warning);

        if (recipients.length < BATCH_SIZE) {
          hasMoreUsers = false;
        } else {
          offset += BATCH_SIZE;
        }
      }

      // 3. Final update to audit record with actual count
      if (totalSent > 0) {
        await client.query(
          'UPDATE broadcasts SET recipient_count = $1 WHERE id = $2',
          [totalSent, broadcastId]
        );
      } else {
        // If nothing sent, we might want to delete the record, but keeping it at 0 is also fine for audit.
        // For strictness, let's keep it 0 as recorded above.
      }

      const resObj: { result: string; recipients_notified: number; meta?: { warnings: { code: string; message: string }[] } } = {

        result: 'success',
        recipients_notified: totalSent,
      };

      if (warnings.length > 0) {
        resObj.meta = {
          warnings: [
            {
              code: 'EMAIL_ENQUEUE_PARTIAL_FAILURE',
              message: warnings.join(' '),
            },
          ],
        };
      }
      return resObj;
    });

    res.json(response);
  } catch (err) {
    console.error('[POST /api/broadcast]', err);
    Sentry.captureException(err);
    res.status(500).json({ result: 'error', message: 'Broadcast failed' });
  }
};

router.post('/', requireAdmin, validate(broadcastSchema), sendBroadcast);

export default router;
