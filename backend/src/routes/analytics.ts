import { Router, RequestHandler } from 'express';
import * as Sentry from '@sentry/node';
import { query } from '../db';

const router = Router();

// ─── GET /api/analytics/summary ───────────────────────────────────────────────

const getSummary: RequestHandler = async (_req, res): Promise<void> => {
  try {
    const { rows } = await query<Record<string, unknown>>(
      'SELECT * FROM v_analytics_summary'
    );
    res.json({
      status: 'success',
      data: rows[0] ?? {}
    });
  } catch (err) {
    console.error('[GET /api/analytics/summary]', err);
    Sentry.captureException(err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
};

// ─── GET /api/analytics/leaderboard ──────────────────────────────────────────

const getLeaderboard: RequestHandler = async (_req, res): Promise<void> => {
  try {
    const { rows } = await query<Record<string, unknown>>(
      'SELECT * FROM v_leaderboard'
    );
    res.json({ data: rows });
  } catch (err) {
    console.error('[GET /api/analytics/leaderboard]', err);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
};

router.get('/summary', getSummary);
router.get('/dashboard', getSummary); // alias for frontend
router.get('/leaderboard', getLeaderboard);

export default router;
