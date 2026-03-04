import { pool } from '../db';
import { logger } from '../utils/logger';
import {
    sendReportConfirmation,
    sendItemResolvedEmail,
    deliverClaimRejectedEmail,
    sendBroadcastChunk,
    EmailJobPayload,
    BroadcastChunkPayload
} from '../services/email';

const RETRY_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_RETRIES = 5;

export async function processPendingEmails() {
    logger.info('📧 Starting email retry worker scan...');

    try {
        const result = await pool.query(
            `SELECT * FROM pending_emails 
       WHERE status = 'pending' AND retry_count < $1 
       ORDER BY created_at ASC 
       LIMIT 50`,
            [MAX_RETRIES]
        );

        if (result.rows.length === 0) {
            logger.info('📧 No pending emails found.');
            return;
        }

        logger.info(`📧 Found ${result.rows.length} pending emails. Processing...`);

        for (const row of result.rows) {
            try {
                const { id, template, payload } = row;

                if (template === 'confirmation') {
                    await sendReportConfirmation(payload as any);
                } else if (template === 'resolved') {
                    await sendItemResolvedEmail(payload as any);
                } else if (template === 'rejected') {
                    await deliverClaimRejectedEmail(payload as any);
                } else if (template === 'broadcast') {
                    await sendBroadcastChunk(payload as any);
                } else {
                    throw new Error(`Unknown email template: ${template}`);
                }

                await pool.query(
                    `UPDATE pending_emails SET status = 'sent', sent_at = NOW() WHERE id = $1`,
                    [id]
                );
                logger.info({ emailId: id }, '📧 Pending email sent successfully');
            } catch (err: any) {
                logger.error({ emailId: row.id, err: err.message }, '📧 Retry attempt failed');

                const newRetryCount = row.retry_count + 1;
                const newStatus = newRetryCount >= MAX_RETRIES ? 'failed' : 'pending';

                await pool.query(
                    `UPDATE pending_emails SET retry_count = $1, status = $2 WHERE id = $3`,
                    [newRetryCount, newStatus, row.id]
                );
            }
        }
    } catch (err: any) {
        logger.error({ err: err.message }, '📧 Email retry worker encountered a fatal error');
    }
}

export function startEmailRetryWorker() {
    if (process.env.NODE_ENV === 'test') return;

    // Run immediately on start
    processPendingEmails();

    // Then schedule
    setInterval(processPendingEmails, RETRY_INTERVAL_MS);
    logger.info('🚀 Email retry worker scheduled (5min interval)');
}
