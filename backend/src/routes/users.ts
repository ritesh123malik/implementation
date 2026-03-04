import { Router, Response } from 'express';
import * as Sentry from '@sentry/node';
import { query } from '../db';
import { AuthenticatedRequest, UserRow } from '../types';
import { validate, registerUserSchema } from '../middleware/validate';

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
           u.id, u.email, u.is_admin, u.created_at,
           COUNT(i.id)::TEXT                                              AS reported,
           COUNT(i.id) FILTER (WHERE i.status = 'Resolved')::TEXT        AS resolved
         FROM users u
         LEFT JOIN items i
           ON i.reporter_email = u.email AND i.deleted_at IS NULL
         WHERE u.email = $1
         GROUP BY u.id, u.email, u.is_admin, u.created_at`,
        [req.user!.email]
      );

      if (!result.rows.length) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const user = result.rows[0];
      const reported = parseInt(user.reported || '0');
      const resolved = parseInt(user.resolved || '0');
      const karma = (resolved * 10) + (reported * 2);

      res.json({
        status: 'success',
        data: {
          uid: req.user!.uid,
          email: user.email,
          name: user.email.split('@')[0],
          is_admin: user.is_admin,
          member_since: user.created_at,
          karma,
          stats: { reported, resolved },
        }
      });
    } catch (err) {
      console.error('[GET /api/users/me]', err);
      res.status(500).json({ error: 'Failed to fetch user profile' });
    }
  }
);

export default router;
