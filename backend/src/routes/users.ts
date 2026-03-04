import { Router, Response } from 'express';
import * as Sentry from '@sentry/node';
import { query } from '../db';
import { AuthenticatedRequest, UserRow } from '../types';
import { validate, registerUserSchema } from '../middleware/validate';
import { ITEM_COMPAT_COLUMNS } from '../models/ItemModel';

const router = Router();

// ─── POST /api/users — REGISTER_USER ─────────────────────────────────────────
// Called fire-and-forget by the frontend on every login (mirrors GAS REGISTER_USER action).
// Ensures every logged-in user is in the DB for broadcast targeting.

router.post(
  '/',
  validate(registerUserSchema),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      // UPSERT — safe to call multiple times with the same email
      await query<UserRow>(
        'INSERT INTO users (email, firebase_uid) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING',
        [req.user!.email, req.user!.uid]
      );

      // 200 OK — body is ignored by the frontend (fire-and-forget)
      res.status(200).json({ result: 'success' });
    } catch (err) {
      console.error('[POST /api/users]', err);
      Sentry.captureException(err);
      // P1 FIX: return 500 on DB error so failures are not invisible in logs/monitoring
      res.status(500).json({ result: 'error', error: 'Failed to register user' });
    }
  }
);

// ─── GET /api/users/me — Current user profile ────────────────────────────────
// Used by the frontend to determine admin status server-side.

router.get(
  '/me',
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      // P2 FIX: single JOIN query replaces two sequential queries (eliminates N+1 pattern)
      const result = await query<UserRow & { reported: string; resolved: string }>(
        `SELECT
           u.id, u.email, u.is_admin, u.created_at, u.karma,
           u.email_notifications_enabled,
           COUNT(i.id)::TEXT                                              AS reported,
           COUNT(i.id) FILTER (WHERE i.status = 'Resolved')::TEXT        AS resolved
         FROM users u
         LEFT JOIN items i
           ON i.reporter_email = u.email AND i.deleted_at IS NULL
         WHERE u.email = $1
         GROUP BY u.id, u.email, u.is_admin, u.created_at, u.karma, u.email_notifications_enabled`,
        [req.user!.email]
      );

      if (!result.rows.length) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const user = result.rows[0];
      const reported = parseInt(user.reported || '0');
      const resolved = parseInt(user.resolved || '0');
      const karma = user.karma;

      res.json({
        status: 'success',
        data: {
          uid: req.user!.uid,
          email: user.email,
          name: user.email.split('@')[0],
          is_admin: user.is_admin,
          member_since: user.created_at,
          karma,
          email_notifications_enabled: user.email_notifications_enabled,
          stats: { reported, resolved },
        }
      });
    } catch (err) {
      console.error('[GET /api/users/me]', err);
      res.status(500).json({ error: 'Failed to fetch user profile' });
    }
  }
);

// ─── GET /api/users/profile — Detailed activity ────────────────────────────────

router.get(
  '/profile',
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      // 1. Fetch user stats (using persistent karma)
      const statsResult = await query<UserRow & { reported: string; resolved: string }>(
        `SELECT
           u.id, u.email, u.karma, u.created_at, u.email_notifications_enabled,
           COUNT(i.id)::TEXT                                              AS reported,
           COUNT(i.id) FILTER (WHERE i.status = 'Resolved')::TEXT        AS resolved
         FROM users u
         LEFT JOIN items i
           ON i.reporter_email = u.email AND i.deleted_at IS NULL
         WHERE u.email = $1
         GROUP BY u.id, u.email, u.karma, u.created_at, u.email_notifications_enabled`,
        [req.user!.email]
      );

      if (!statsResult.rows.length) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const user = statsResult.rows[0];

      // 2. Fetch reported items (using compat columns)
      const reportedResult = await query<Record<string, unknown>>(
        `SELECT ${ITEM_COMPAT_COLUMNS} FROM items i WHERE i.reporter_email = $1 AND i.deleted_at IS NULL ORDER BY i.row_seq DESC`,
        [req.user!.email]
      );

      // 3. Fetch items resolved by this user (if any)
      const resolvedResult = await query<Record<string, unknown>>(
        `SELECT ${ITEM_COMPAT_COLUMNS} FROM items i WHERE i.resolved_by_email = $1 AND i.deleted_at IS NULL ORDER BY i.row_seq DESC`,
        [req.user!.email]
      );

      res.json({
        status: 'success',
        data: {
          profile: {
            email: user.email,
            member_since: user.created_at,
            karma: user.karma,
            email_notifications_enabled: user.email_notifications_enabled,
            stats: {
              reported: parseInt(user.reported || '0'),
              resolved: parseInt(user.resolved || '0'),
            }
          },
          items: {
            reported: reportedResult.rows,
            resolved: resolvedResult.rows
          }
        }
      });
    } catch (err) {
      console.error('[GET /api/users/profile]', err);
      res.status(500).json({ error: 'Failed to fetch detailed profile' });
    }
  }
);
// ─── PATCH /api/users/me — Update profile ────────────────────────────────
// Allows users to toggle notification preferences.

router.patch(
  '/me',
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { email_notifications_enabled } = req.body;

      if (typeof email_notifications_enabled !== 'boolean') {
        res.status(400).json({ error: 'Invalid preference value' });
        return;
      }

      const result = await query<UserRow>(
        `UPDATE users 
         SET email_notifications_enabled = $1 
         WHERE email = $2 
         RETURNING email_notifications_enabled`,
        [email_notifications_enabled, req.user!.email]
      );

      if (!result.rows.length) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({
        status: 'success',
        data: { email_notifications_enabled: result.rows[0].email_notifications_enabled }
      });
    } catch (err) {
      console.error('[PATCH /api/users/me]', err);
      res.status(500).json({ error: 'Failed to update user profile' });
    }
  }
);

export default router;
