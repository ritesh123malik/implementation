import { Response, NextFunction, RequestHandler } from 'express';
import { query } from '../db';
import { AuthenticatedRequest } from '../types';

/**
 * requireOwnership(paramField)
 *
 * Verifies the authenticated user owns the `items` row identified by
 * req.params[paramField] (a UUID). Admins bypass this check — they can
 * act on any row (e.g., to resolve a report, delete spam).
 *
 * Ownership is checked against items.reporter_email in the DB.
 * It is NEVER derived from the request body or any client-provided header.
 *
 * Usage:
 *   router.delete('/items/:id', requireAuth, requireOwnership('id'), handler)
 *   router.patch( '/items/:id', requireAuth, requireOwnership('id'), handler)
 *
 * Returns:
 *   404 — item not found or soft-deleted
 *   403 — authenticated user does not own the item (and is not admin)
 */
export function requireOwnership(paramField = 'id'): RequestHandler {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    // Admins can act on any resource — skip ownership check
    if (req.user?.is_admin) {
      next();
      return;
    }

    const resourceId = req.params[paramField];

    if (!resourceId) {
      res.status(400).json({ error: `Missing route parameter: ${paramField}` });
      return;
    }

    try {
      // Check by UUID (new) — rowIndex (legacy) lookup handled in the route
      const { rows } = await query<{ reporter_email: string }>(
        'SELECT reporter_email FROM items WHERE id = $1 AND deleted_at IS NULL',
        [resourceId]
      );

      if (!rows.length) {
        res.status(404).json({ error: 'Item not found.' });
        return;
      }

      if (rows[0].reporter_email !== req.user?.email) {
        res.status(403).json({
          error: 'You do not have permission to modify this item.',
        });
        return;
      }

      next();
    } catch (err) {
      console.error('[requireOwnership] DB error:', err);
      res.status(500).json({ error: 'Ownership check failed.' });
    }
  };
}
