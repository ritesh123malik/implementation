/**
 * adminHealth.ts
 *
 * GET /api/admin/health
 *
 * Internal dashboard endpoint — admin only.
 * Aggregates live system metrics into a single JSON response:
 *   - Database stats (from existing v_analytics_summary view)
 *   - BullMQ queue counts (email, broadcast, ocr)
 *   - In-process latency percentiles + error rate (from metricsCollector)
 *   - Derived health status: "healthy" | "degraded" | "critical"
 *
 * Auth:    requireAdmin middleware (is_admin checked against DB row)
 * Caching: Cache-Control: no-store (never cache health data)
 * Cost:    3 cheap DB queries + 3 Redis queue-count reads; ~20-80ms total.
 */

import { Router, RequestHandler } from 'express';
import { Queue } from 'bullmq';
import * as Sentry from '@sentry/node';
import { query } from '../db';
import { getRedisClient } from '../redis';
import { getMetrics } from '../middleware/metricsCollector';
import { requireAdmin } from '../middleware/adminGuard';

const router = Router();

// Re-use same redis config as other queue services
const redisConn = {
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
};

const QUEUE_NAMES = ['email', 'broadcast', 'ocr'] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

interface QueueCounts {
    waiting: number;
    active: number;
    failed: number;
    completed: number;
}

async function getQueueCounts(): Promise<Record<string, QueueCounts>> {
  const results: Record<string, QueueCounts> = {};

  await Promise.all(
    QUEUE_NAMES.map(async (name) => {
      try {
        const q = new Queue(name, { connection: redisConn });
        const counts = await q.getJobCounts('waiting', 'active', 'failed', 'completed');
        await q.close();
        results[name] = counts as unknown as QueueCounts;
      } catch {
        // Redis unavailable — report zeros rather than failing the whole endpoint
        results[name] = { waiting: 0, active: 0, failed: 0, completed: 0 };
      }
    })
  );

  return results;
}

async function getDatabaseStats(): Promise<Record<string, unknown> | null> {
  try {
    const [summary, extra] = await Promise.all([
      // Existing analytics view — free query
      query<Record<string, unknown>>('SELECT * FROM v_analytics_summary').then(r => r.rows[0]),

      // Additional stats not in the view
      query<{ reports_today: string; active_users_24h: string }>(`
        SELECT
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours') AS reports_today,
          COUNT(DISTINCT reporter_uid) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours') AS active_users_24h
        FROM items
        WHERE deleted_at IS NULL
      `).then(r => r.rows[0]),
    ]);

    return {
      ...summary,
      reports_today: Number(extra?.reports_today ?? 0),
      active_users_24h: Number(extra?.active_users_24h ?? 0),
    };
  } catch (err) {
    console.error('[AdminHealth] DB stats fetch failed:', err);
    return null;
  }
}

function deriveStatus(
  queues: Record<string, QueueCounts>,
  db: Record<string, unknown> | null,
  p95: number
): 'healthy' | 'degraded' | 'critical' {
  const totalFailed = Object.values(queues).reduce((sum, q) => sum + q.failed, 0);
  if (!db || totalFailed > 10) return 'critical';
  if (totalFailed > 0 || p95 > 500) return 'degraded';
  return 'healthy';
}

// ─── Route ────────────────────────────────────────────────────────────────────

const healthHandler: RequestHandler = async (_req, res): Promise<void> => {
  try {
    const [db, queues, redis] = await Promise.all([
      getDatabaseStats(),
      getQueueCounts(),
      getRedisClient().then(c => !!c).catch(() => false),
    ]);

    const metrics = getMetrics();
    const status = deriveStatus(queues, db, metrics.p95_ms);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      timestamp: new Date().toISOString(),
      status,
      infrastructure: {
        database: db ? 'connected' : 'unavailable',
        redis: redis ? 'connected' : 'unavailable',
      },
      database: db ?? { error: 'unavailable' },
      queues,
      performance: metrics,
    });
  } catch (err) {
    Sentry.captureException(err);
    res.status(500).json({ error: 'Failed to collect health metrics' });
  }
};

// requireAdmin cast needed because the guard accepts AuthenticatedRequest
router.get('/health', requireAdmin as unknown as RequestHandler, healthHandler);

export default router;
