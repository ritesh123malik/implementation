import { Router, Request, Response } from 'express';
import { checkDbConnection } from '../db';

const router = Router();

// ─── GET /api/health ──────────────────────────────────────────────────────────
// Public endpoint — no auth required.
// Used by load balancers, uptime monitors, and docker healthchecks.

router.get('/', async (_req: Request, res: Response): Promise<void> => {
  const dbOk = await checkDbConnection();

  const status = dbOk ? 'ok' : 'degraded';
  const httpStatus = dbOk ? 200 : 503;

  res.status(httpStatus).json({
    status,
    db: dbOk ? 'connected' : 'error',
    timestamp: new Date().toISOString(),
    uptime_seconds: Math.floor(process.uptime()),
    env: process.env.NODE_ENV,
  });
});

export default router;
