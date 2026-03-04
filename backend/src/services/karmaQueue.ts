import { Queue } from 'bullmq';
import { config } from '../config';
import { logger } from '../utils/logger';

// ─── Karma Queue Producer ────────────────────────────────────────────────────

/**
 * karmaQueue — BullMQ instance for background karma processing.
 * Connection logic falls back to memory if Redis is unavailable (managed by BullMQ/IORedis).
 */
export const karmaQueue = new Queue('karmaQueue', {
    connection: {
        url: config.REDIS_URL,
    },
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 5000, // Wait 5s before first retry
        },
        removeOnComplete: true,
        removeOnFail: 1000,
    }
});

export type KarmaJobType = 'REPORT_POSTED' | 'ITEM_RESOLVED';

export interface KarmaJobData {
    type: KarmaJobType;
    itemId: string;
    userEmail: string;
    userUid: string;
    points: number;
}

/**
 * enqueKarmaUpdate — adds a karma job to the background queue.
 * Idempotency is enforced by using the itemId + type as the jobId.
 */
export async function enqueueKarmaUpdate(data: KarmaJobData): Promise<boolean> {
    try {
        // Unique jobId prevents duplicate processing of the SAME event (idempotency layer 1)
        const jobId = `karma:${data.type}:${data.itemId}`;

        await karmaQueue.add(data.type, data, { jobId });

        logger.info({ itemId: data.itemId, type: data.type }, '✅ Karma update queued');
        return true;
    } catch (err) {
        logger.error({ err: (err as Error).message }, '❌ Failed to enqueue karma update');
        return false;
    }
}
