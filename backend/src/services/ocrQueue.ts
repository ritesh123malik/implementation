/**
 * ocrQueue.ts  —  API-side (enqueue only)
 *
 * This module runs in the EXPRESS API process.
 * It owns ONLY the BullMQ Queue (producer side) — never the Worker.
 *
 * The Worker runs in a completely separate OS process: src/workers/ocrWorkerHost.ts
 * That process connects to the same Redis "ocr" queue and picks up jobs independently.
 *
 * Separation prevents Tesseract CPU spikes from blocking the Express event loop.
 *
 *  API Process (this file)            OCR Worker Process
 *  ───────────────────────            ───────────────────────
 *  Queue.add('ocr', job) ──Redis──▶  Worker.process(job)
 *                                     Tesseract.recognize(...)
 *                                     UPDATE items SET ocr_text
 */

import { Queue } from 'bullmq';

// ─── Redis connection ─────────────────────────────────────────────────────────

const redisConnection = {
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
};

// ─── Job types ────────────────────────────────────────────────────────────────

export interface OcrJob {
  itemId: string;    // UUID of the items row
  imageUrl: string;  // Validated Cloudinary HTTPS URL
}

// ─── Queue instance (producer only) ──────────────────────────────────────────

let ocrQueue: Queue<OcrJob> | null = null;
let ocrAvailable = false;

// ─── Init ─────────────────────────────────────────────────────────────────────

/**
 * initOcrQueue()
 * Creates the BullMQ Queue client (producer only — no Worker in this process).
 * Gracefully degrades if Redis is unavailable: OCR is disabled but reports work normally.
 */
export async function initOcrQueue(): Promise<void> {
  try {
    // Test Redis connectivity before creating the queue
    const { createClient } = await import('redis');
    const testClient = createClient({
      socket: { host: redisConnection.host, port: redisConnection.port, connectTimeout: 3000 },
    });
    await testClient.connect();
    await testClient.ping();
    await testClient.disconnect();

    ocrQueue = new Queue<OcrJob>('ocr', {
      connection: redisConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },  // 30s, 5m, 30m
        removeOnComplete: { count: 50 },
        removeOnFail: false,   // keep failed jobs for inspection
      },
    });

    ocrAvailable = true;
    console.log('✅ OCR queue client initialized (producer-only — worker runs separately)');
  } catch {
    ocrAvailable = false;
    console.warn('[OcrQueue] Redis unavailable — OCR disabled (reports still work normally)');
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * enqueueOcr()
 * Fire-and-forget: adds an OCR job to the Redis queue for the worker process to pick up.
 * Never throws — failure here must not affect the API response.
 * Silently no-ops if Redis unavailable or imageUrl is empty.
 */
export async function enqueueOcr(itemId: string, imageUrl: string | null | undefined): Promise<void> {
  if (!ocrAvailable || !ocrQueue || !imageUrl) return;

  try {
    await ocrQueue.add('process-ocr', { itemId, imageUrl });
  } catch (err: unknown) {
    const error = err as Error;
    console.warn(`[OcrQueue] Failed to enqueue for item ${itemId}:`, error.message);

    // Never propagate — OCR is a best-effort enhancement
  }
}
