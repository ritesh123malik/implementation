/**
 * ocrWorkerHost.ts
 *
 * Standalone OCR worker process — runs SEPARATELY from the Express API.
 * Start with: npm run worker:ocr  (or  node dist/workers/ocrWorkerHost.js)
 *
 * Why a separate process?
 *   Tesseract.js is synchronous/CPU-bound and blocks the Node.js event loop.
 *   Running it in the same process as Express causes cascading 503s under load.
 *   This process owns the BullMQ Worker, the API process owns only the Queue.
 *
 * ┌────────────────────────┐     Redis      ┌─────────────────────────────┐
 * │  API Process           │ ──── jobs ───▶ │  OCR Worker Process         │
 * │  (Express)             │                │  (this file)                │
 * │  ocrQueue.ts: enqueue  │                │  BullMQ Worker + Tesseract  │
 * └────────────────────────┘                │  Health: HTTP :3001/health  │
 *                                           └─────────────────────────────┘
 *
 * Lifecycle:
 *   1. Startup: connect Redis, create Worker, start health HTTP server
 *   2. Running: process jobs with concurrency:2, retry 3× with exponential backoff
 *   3. Shutdown (SIGTERM): drain in-progress jobs, close gracefully
 *
 * Health check: GET http://localhost:3001/health
 *   → { status: "ok"|"degraded", activeJobs, failedJobs, uptime }
 */

import { Worker, Queue, Job } from 'bullmq';
import Tesseract from 'tesseract.js';
import https from 'https';
import http from 'http';
import * as Sentry from '@sentry/node';
import { Pool } from 'pg';
import dotenvSafe from 'dotenv-safe';
import { sanitizeText } from '../utils/sanitizer';
import { logger } from '../utils/logger';

// ─── Bootstrap ───────────────────────────────────────────────────────────────

try {
  dotenvSafe.config({
    path: process.env.ENV_FILE ?? '.env',
    example: '.env.example',
    allowEmptyValues: false,
  });
} catch (err: unknown) {
  const error = err as Error;
  console.error('\n❌ MISSING REQUIRED ENV VARS (OCR Worker):', error.message);
  process.exit(1);
}


if (process.env.SENTRY_DSN) {
  Sentry.init({ dsn: process.env.SENTRY_DSN });
}

// ─── DB pool (worker-owned, separate from API pool) ──────────────────────────

const db = new Pool({
  connectionString: process.env.DATABASE_URL!,
  max: 3,                      // OCR worker needs very few connections
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 10_000,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// ─── Redis connection ─────────────────────────────────────────────────────────

const redisConnection = {
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
};

// ─── OCR job types ────────────────────────────────────────────────────────────

interface OcrJob {
  itemId: string;
  imageUrl: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fetchImageBuffer(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    }).on('error', reject);
  });
}

function optimizeCloudinaryUrl(url: string): string {
  return url.replace('/upload/', '/upload/w_1024,h_1024,c_limit,f_jpg,q_auto/');
}

// ─── Job processor ───────────────────────────────────────────────────────────

async function processOcrJob(job: Job<OcrJob>): Promise<void> {
  const { itemId, imageUrl } = job.data;

  logger.info({
    jobId: job.id, itemId, attempt: job.attemptsMade + 1,
  }, 'OCR job started');

  const start = Date.now();

  // 1. Fetch optimized image (smaller → faster Tesseract)
  const imageBuffer = await fetchImageBuffer(optimizeCloudinaryUrl(imageUrl));

  // 2. Run Tesseract OCR
  const { data: { text, confidence } } = await Tesseract.recognize(imageBuffer, 'eng', {
    logger: () => { },   // suppress verbose progress logs
  });

  const cleanText = sanitizeText(text.replace(/\s+/g, ' '));
  const durationMs = Date.now() - start;

  if (cleanText.length === 0) {
    logger.info({ jobId: job.id, itemId, durationMs, confidence }, 'OCR complete - no text found');
    return;
  }

  // 3. Persist to DB (cap at 4000 chars) and rebuild search_vector.
  //    Fix SRCH-007: previously only ocr_text was updated, which left the
  //    search_vector stale. Now we rebuild it to include the OCR text at
  //    weight 'C' (lower than title 'A' and description 'B'), so image
  //    content immediately becomes searchable after OCR completes.
  await db.query(
    `UPDATE items
     SET ocr_text = $1,
         search_vector =
           setweight(to_tsvector('english', COALESCE(item,        '')), 'A') ||
           setweight(to_tsvector('english', COALESCE(description, '')), 'B') ||
           setweight(to_tsvector('english', $1),                         'C')
     WHERE id = $2`,
    [cleanText.substring(0, 4000), itemId]
  );

  logger.info({
    jobId: job.id, itemId, chars: cleanText.length, confidence, durationMs,
  }, 'OCR job complete');
}

// ─── Dead-letter handler ──────────────────────────────────────────────────────

function onFailed(job: Job | undefined, err: Error): void {
  if (!job) return;
  const maxAttempts = (job.opts.attempts ?? 3);
  const isDead = job.attemptsMade >= maxAttempts;

  logger.error({
    event: isDead ? 'ocr_dead_letter' : 'ocr_retry',
    jobId: job.id,
    itemId: (job.data as OcrJob).itemId,
    attempt: job.attemptsMade,
    maxAttempts,
    error: err.message,
  }, isDead ? 'OCR job failed permanently' : 'OCR job failed - retrying');

  if (isDead) {
    Sentry.captureException(err, {
      tags: { itemId: (job.data as OcrJob).itemId, jobId: job.id },
    });
  }
}

// ─── Startup ─────────────────────────────────────────────────────────────────

async function start(): Promise<void> {
  // Test DB connectivity
  await db.query('SELECT 1');
  logger.info('✅ OCR Worker: DB connected');

  // Create BullMQ worker
  const worker = new Worker<OcrJob>('ocr', processOcrJob, {
    connection: redisConnection,
    concurrency: 2,              // CPU-bound — keep low
    limiter: {
      max: 10,                 // max 10 jobs per duration window
      duration: 60_000,        // per minute (burst protection)
    },
  });

  // Read-only queue for health reporting
  const queue = new Queue<OcrJob>('ocr', { connection: redisConnection });

  worker.on('failed', onFailed);

  worker.on('completed', (job) => {
    console.info(JSON.stringify({
      level: 'info', event: 'ocr_job_done',
      jobId: job.id, itemId: (job.data as OcrJob).itemId,
    }));
  });

  worker.on('error', (err) => {
    console.error('[OCR Worker] Worker error:', err);
    Sentry.captureException(err);
  });

  logger.info('✅ OCR Worker: BullMQ worker started (concurrency: 2)');

  // ── Health HTTP server ────────────────────────────────────────────────────
  // Exposed on WORKER_HEALTH_PORT (default 3001) so Railway/Render/uptime
  // monitors can ping it independently from the API health check endpoint.
  // GET /health → { status, activeJobs, failedJobs, uptime, version }

  const HEALTH_PORT = Number(process.env.WORKER_HEALTH_PORT ?? 3001);

  const healthServer = http.createServer(async (req, res) => {
    if (req.method !== 'GET' || req.url !== '/health') {
      res.writeHead(404);
      res.end();
      return;
    }

    try {
      const [counts] = await Promise.all([
        queue.getJobCounts('active', 'waiting', 'failed', 'completed'),
      ]);

      const isHealthy = worker.isRunning() && counts.failed < 5;

      res.writeHead(isHealthy ? 200 : 503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: isHealthy ? 'ok' : 'degraded',
        workerRunning: worker.isRunning(),
        jobs: counts,
        uptime: Math.floor(process.uptime()),
        pid: process.pid,
      }));
    } catch (err) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'error', error: (err as Error).message }));
    }
  });

  healthServer.listen(HEALTH_PORT, () => {
    logger.info({ port: HEALTH_PORT }, '✅ OCR Worker: health server started');
  });

  // ── Graceful shutdown ─────────────────────────────────────────────────────
  // On SIGTERM: stop accepting new jobs, wait for active jobs to finish,
  // then close DB + health server cleanly. Railway sends SIGTERM before SIGKILL.

  async function shutdown(signal: string): Promise<void> {
    logger.info({ signal }, '[OCR Worker] Shutdown signal received — draining active jobs…');

    // Close worker first (stops accepting) — waits up to 30s for active jobs
    await worker.close();
    await queue.close();
    healthServer.close();
    await db.end();

    logger.info('[OCR Worker] Graceful shutdown complete.');
    process.exit(0);
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Catch uncaught errors so the process doesn't die silently on a bad job
  process.on('uncaughtException', (err) => {
    logger.error(err, '[OCR Worker] Uncaught exception');
    Sentry.captureException(err);
    // Don't exit — BullMQ retry will handle job-level failures
  });
}

start().catch((err) => {
  console.error('[OCR Worker] Startup failed:', err);
  Sentry.captureException(err);
  process.exit(1);
});
