import { Worker, Job } from 'bullmq';
import { pool } from '../db';
import { config } from '../config';
import { logger } from '../utils/logger';
import { KarmaJobData } from './karmaQueue';

// ─── Karma Queue Worker ──────────────────────────────────────────────────────

/**
 * karmaWorker — processes background karma updates with strict idempotency.
 */
export const karmaWorker = new Worker<KarmaJobData>(
    'karmaQueue',
    async (job: Job<KarmaJobData>) => {
        const { type, itemId, userEmail, points } = job.data;

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // 1. Double-Check Idempotency (Idempotency layer 2: Database Check)
            // Check if this specific karma event has already been recorded in the items table.
            const flagColumn = type === 'REPORT_POSTED' ? 'reporting_karma_awarded' : 'karma_awarded';

            const checkResult = await client.query(
                `SELECT ${flagColumn}, status FROM items WHERE id = $1 OR row_seq::text = $1 FOR UPDATE`,
                [itemId]
            );

            if (checkResult.rowCount === 0) {
                throw new Error(`Item ${itemId} not found`);
            }

            const item = checkResult.rows[0];
            if (item[flagColumn]) {
                logger.warn({ itemId, type }, '⚠️ Karma already awarded for this event. Skipping.');
                await client.query('COMMIT');
                return;
            }

            // 2. Resolve target user
            // We use email as the primary key for user lookup.
            const userResult = await client.query(
                'SELECT email FROM users WHERE email = $1 FOR UPDATE',
                [userEmail]
            );

            if (userResult.rowCount === 0) {
                // This shouldn't happen as users are registered on login, but we handle it.
                logger.error({ userEmail }, '❌ Target user not found for karma update');
                throw new Error('User not found');
            }

            // 3. Atomically update user karma
            await client.query(
                'UPDATE users SET karma = karma + $1 WHERE email = $2',
                [points, userEmail]
            );

            // 4. Mark item as processed for this karma type
            await client.query(
                `UPDATE items SET ${flagColumn} = TRUE WHERE id = $1 OR row_seq::text = $1`,
                [itemId]
            );

            await client.query('COMMIT');
            logger.info({ userEmail, points, type, itemId }, '✨ Karma awarded successfully');

        } catch (err) {
            await client.query('ROLLBACK');
            logger.error({ err: (err as Error).message, itemId, type }, '❌ Karma job failed');
            throw err; // Re-throw to trigger BullMQ retry
        } finally {
            client.release();
        }
    },
    {
        connection: {
            url: config.REDIS_URL,
        },
        concurrency: 5, // Process 5 jobs at once
    }
);

karmaWorker.on('completed', (job) => {
    logger.info({ jobId: job.id }, '✅ Karma job completed');
});

karmaWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, '❌ Karma job failed consistently');
});
