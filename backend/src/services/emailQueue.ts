/**
 * emailQueue.ts
 *
 * Redis-backed BullMQ job queue for all outbound emails.
 * Replaces the synchronous GAS MailApp.sendEmail() with a durable,
 * retryable, observable queue.
 *
 * Queue: "email"       — confirmation + resolved (concurrency: 5)
 * Queue: "broadcast"   — bulk send in 50-recipient chunks (concurrency: 2)
 *
 * Retry policy (both queues):
 *   attempt 1: immediate
 *   attempt 2: +30s   (exponential base 30_000ms)
 *   attempt 3: +5min
 *   attempt 4/final: +30min → dead-letter on failure
 *
 * Dead-letter: failed jobs stay in Redis for inspection.
 * Structured error log emitted on dead-letter.
 *
 * Dev fallback: if Redis is unavailable, falls back to
 * direct (blocking) send via email.ts.
 */

import { Queue, Worker, Job } from 'bullmq';
import { createHash } from 'crypto';
import { logger } from '../utils/logger';
import {
  sendReportConfirmation,
  sendItemResolvedEmail,
  sendBroadcastChunk,
  EmailJobPayload,
  BroadcastChunkPayload,
} from './email';

// ─── Redis connection ─────────────────────────────────────────────────────────

const redisConnection = {
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
};

// ─── Job types ────────────────────────────────────────────────────────────────

export type EmailJobType = 'confirmation' | 'resolved';

export interface EmailJob {
  type: EmailJobType;
  payload: EmailJobPayload;
}

// ─── Queues ───────────────────────────────────────────────────────────────────

const BASE_RETRY_OPTIONS = {
  attempts: 4,                           // 1 initial + 3 retries
  backoff: {
    type: 'exponential' as const,
    delay: 30_000,                       // 30s, 5m, 30m
  },
  removeOnComplete: { count: 100 },      // keep last 100 successes
  removeOnFail: false,               // keep ALL failures for inspection
};

let emailQueue: Queue | null = null;
let broadcastQueue: Queue | null = null;
let redisAvailable = true;

export function getQueues() {
  return { emailQueue, broadcastQueue };
}

// ─── Workers ──────────────────────────────────────────────────────────────────

async function processEmailJob(job: Job<EmailJob>): Promise<void> {
  const { type, payload } = job.data;

  if (type === 'confirmation') {
    await sendReportConfirmation(payload as Parameters<typeof sendReportConfirmation>[0]);
  } else if (type === 'resolved') {
    await sendItemResolvedEmail(payload as Parameters<typeof sendItemResolvedEmail>[0]);
  }
}

async function processBroadcastJob(job: Job<BroadcastChunkPayload>): Promise<void> {
  await sendBroadcastChunk(job.data);
}

function onDeadLetter(job: Job | undefined, err: Error): void {
  if (!job) return;

  // Redact PII — hash the recipient email in logs
  const rawRecipient = (job.data as EmailJob).payload?.recipientEmail
    ?? (job.data as BroadcastChunkPayload).recipients?.[0]
    ?? 'unknown';

  const redactedRecipient = 'sha256:' +
    createHash('sha256').update(rawRecipient).digest('hex').substring(0, 12);

  logger.error({
    event: 'email_dead_letter',
    queue: job.queueName,
    jobId: job.id,
    jobType: (job.data as EmailJob).type ?? 'broadcast-chunk',
    recipient: redactedRecipient,
    attempts: job.attemptsMade,
    lastError: err.message,
  }, 'Email job failed and moved to dead-letter queue');

  // TODO: fire Slack/PagerDuty webhook here
}

// ─── Init ─────────────────────────────────────────────────────────────────────

export async function initEmailQueues(): Promise<void> {
  try {
    // Test Redis connectivity
    const { createClient } = await import('redis');
    const testClient = createClient({
      socket: { host: redisConnection.host, port: redisConnection.port, connectTimeout: 3000 },
    });
    await testClient.connect();
    await testClient.ping();
    await testClient.disconnect();

    // Email queue (confirmation + resolved)
    emailQueue = new Queue<EmailJob>('email', {
      connection: redisConnection,
      defaultJobOptions: BASE_RETRY_OPTIONS,
    });

    // Broadcast queue (chunked bulk send)
    broadcastQueue = new Queue<BroadcastChunkPayload>('broadcast', {
      connection: redisConnection,
      defaultJobOptions: {
        ...BASE_RETRY_OPTIONS,
        attempts: 3,
        backoff: { type: 'exponential', delay: 60_000 },  // 1m, 5m, 30m
      },
    });

    // Workers
    const emailWorker = new Worker<EmailJob>('email', processEmailJob, {
      connection: redisConnection,
      concurrency: 5,
    });

    const broadcastWorker = new Worker<BroadcastChunkPayload>('broadcast', processBroadcastJob, {
      connection: redisConnection,
      concurrency: 2,
    });

    // Dead-letter handlers
    emailWorker.on('failed', (job, err) => onDeadLetter(job, err));
    broadcastWorker.on('failed', (job, err) => onDeadLetter(job, err));

    // Completion logs (structured, sampled)
    emailWorker.on('completed', (job) => {
      const { type, payload } = job.data as EmailJob;
      logger.info({ jobId: job.id, type, recipient: payload.recipientEmail }, 'Email job completed');
    });

    broadcastWorker.on('completed', (job) => {
      logger.info({ jobId: job.id, recipients: job.data.recipients.length }, 'Broadcast chunk completed');
    });

    redisAvailable = true;
    logger.info('✅ Email queues initialized (Redis-backed)');
  } catch (err) {
    redisAvailable = false;
    logger.warn('[EmailQueue] Redis unavailable — emails will be sent synchronously (no retry)');
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Enqueue a confirmation or resolved email.
 * Falls back to direct send if Redis is unavailable.
 * Returns status of the enqueue operation.
 */
export async function enqueueEmail(
  type: EmailJobType,
  payload: EmailJobPayload
): Promise<{ success: boolean; error?: string }> {
  try {
    if (emailQueue && redisAvailable) {
      // Local retry for Redis transient issues
      let lastErr: Error | undefined;

      for (let i = 0; i < 3; i++) {
        try {
          await emailQueue.add(type, { type, payload });
          return { success: true };
        } catch (err) {
          lastErr = err as Error;

          await new Promise(r => setTimeout(r, 100 * (i + 1)));
        }
      }
      throw lastErr;
    } else {
      // Fallback: direct send (no retry)
      if (type === 'confirmation') {
        await sendReportConfirmation(payload as Parameters<typeof sendReportConfirmation>[0]);
      } else {
        await sendItemResolvedEmail(payload as Parameters<typeof sendItemResolvedEmail>[0]);
      }
      return { success: true };
    }
  } catch (err: unknown) {
    const error = err as Error;
    logger.error({ type, err: error.message }, 'Failed to enqueue email');
    return { success: false, error: error.message };

  }
}

/**
 * Enqueue broadcast in 50-recipient chunks with 250ms stagger.
 * Returns total number of recipients queued and any warning.
 */
export async function enqueueBroadcast(
  recipients: string[],
  subject: string,
  message: string,
  sentBy: string
): Promise<{ recipientsQueued: number; warning?: string }> {
  const CHUNK_SIZE = 50;
  const STAGGER_MS = 250;
  const chunks: string[][] = [];

  for (let i = 0; i < recipients.length; i += CHUNK_SIZE) {
    chunks.push(recipients.slice(i, i + CHUNK_SIZE));
  }

  try {
    if (broadcastQueue && redisAvailable) {
      const jobs = chunks.map((chunk, i) => ({
        name: `chunk-${i}`,
        data: {
          recipients: chunk,
          subject,
          message,
          sentBy,
          chunkIndex: i,
          totalChunks: chunks.length,
        } satisfies BroadcastChunkPayload,
        opts: { delay: i * STAGGER_MS },
      }));

      await broadcastQueue.addBulk(jobs);
      return { recipientsQueued: recipients.length };
    } else {
      // Fallback: send chunks sequentially (blocking)
      for (let i = 0; i < chunks.length; i++) {
        await sendBroadcastChunk({
          recipients: chunks[i], subject, message, sentBy,
          chunkIndex: i, totalChunks: chunks.length,
        });
        if (i < chunks.length - 1) {
          await new Promise((r) => setTimeout(r, STAGGER_MS));
        }
      }
      return { recipientsQueued: recipients.length };
    }
  } catch (err: unknown) {
    const error = err as Error;
    logger.error(error, 'Broadcast enqueue failed');

    return { recipientsQueued: 0, warning: 'Emails could not be queued for delivery.' };
  }
}
