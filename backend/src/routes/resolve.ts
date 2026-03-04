import { Router, Response, NextFunction } from 'express';

import * as Sentry from '@sentry/node';
import { query } from '../db';
import { AuthenticatedRequest, ItemRow } from '../types';
import { validate, resolveSchema } from '../middleware/validate';
import { enqueueEmail } from '../services/emailQueue';
import { enqueueKarmaUpdate } from '../services/karmaQueue';

const router = Router({ mergeParams: true });

// Middleware to check for either admin role OR ownership of the item
const requireAdminOrOwnership = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {

  // First, check if the user is an admin
  if (req.user?.is_admin) {
    return next();
  }

  // If not admin, check for ownership
  // This assumes 'id' in req.params is the item ID
  try {
    const { id } = req.params;
    let result;

    if (id.length > 10) { // Likely a UUID
      result = await query<ItemRow>(
        'SELECT reporter_email FROM items WHERE id = $1',
        [id]
      );
    } else { // Likely a rowIndex (numeric string)
      result = await query<ItemRow>(
        'SELECT reporter_email FROM items WHERE row_seq = $1',
        [id]
      );
    }

    if (!result.rows.length) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const item = result.rows[0];
    if (item.reporter_email === req.user?.email) {
      return next();
    } else {
      return res.status(403).json({ error: 'Forbidden: You do not own this item.' });
    }
  } catch (err) {
    console.error('[requireAdminOrOwnership] Error checking ownership:', err);
    return res.status(500).json({ error: 'Internal server error during ownership check.' });
  }
};

router.post(
  '/:id/resolve',
  requireAdminOrOwnership,
  validate(resolveSchema),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      let result;

      if (id.length > 10) { // UUID update
        result = await query<ItemRow>(
          `UPDATE items
           SET status = 'Resolved', resolved_by_email = $1, resolved_at = NOW()
           WHERE id = $2 AND status = 'Open'
           RETURNING *`,
          [req.user!.email, id]
        );
      } else { // rowIndex update
        result = await query<ItemRow>(
          `UPDATE items
           SET status = 'Resolved', resolved_by_email = $1, resolved_at = NOW()
           WHERE row_seq = $2 AND status = 'Open'
           RETURNING *`,
          [req.user!.email, id]
        );
      }

      if (!result.rows.length) {
        res.status(404).json({ error: 'Item not found or already resolved' });
        return;
      }

      const resolvedItem = result.rows[0];

      // Notify original reporter via queue
      const emailResult = await enqueueEmail('resolved', {
        recipientEmail: resolvedItem.reporter_email,
        itemName: resolvedItem.item,
        resolvedBy: req.user!.email,
      });

      // ── Karma: +10 points for resolution
      enqueueKarmaUpdate({
        type: 'ITEM_RESOLVED',
        itemId: resolvedItem.id,
        userEmail: req.user!.email,
        userUid: req.user!.uid,
        points: 10
      });

      const response: { result: string; meta?: { warnings: { code: string; message: string }[] } } = { result: 'success' };


      if (!emailResult.success) {
        response.meta = {
          warnings: [
            {
              code: 'EMAIL_ENQUEUE_FAILED',
              message: 'Item resolved, but notification email could not be queued. Owner may not be notified immediately.',
            },
          ],
        };
      }

      res.json(response);
    } catch (err) {
      console.error('[POST /api/items/:id/resolve]', err);
      Sentry.captureException(err);
      res.status(500).json({ result: 'error', message: 'Failed to resolve item' });
    }
  }
);

export default router;
