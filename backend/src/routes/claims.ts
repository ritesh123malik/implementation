import { Router, Response } from 'express';
import * as Sentry from '@sentry/node';
import { query, pool } from '../db';
import { AuthenticatedRequest, ClaimRow } from '../types';
import { validate, updateClaimSchema, UpdateClaimBody } from '../middleware/validate';
import { enqueueEmail } from '../services/emailQueue';

const router = Router();

/**
 * Maps a database ClaimRow to the public Claim wire shape.
 */
function toClaim(row: ClaimRow) {
    return {
        ...row,
        created_at: row.created_at.toISOString(),
        resolved_at: row.resolved_at?.toISOString(),
    };
}

// ─── PATCH /api/claims/:claimId — UPDATE_CLAIM_STATUS ──────────────────────────
// Only the original item poster can approve or reject a claim.

router.patch(
    '/:claimId',
    validate(updateClaimSchema),
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
        const { claimId } = req.params;
        const { status } = req.body as UpdateClaimBody;
        const user = req.user!;

        const client = await pool.connect();

        // Email payloads assembled inside transaction, sent OUTSIDE.
        // Critical: never hold a DB row lock while waiting for Redis.
        let approvedEmailPayload: Parameters<typeof enqueueEmail>[1] | null = null;
        let rejectionPayload: {
            recipientEmail: string; claimantName: string; itemTitle: string;
            itemCategory: string; happenedAt: string; claimMessage: string;
        } | null = null;

        try {
            await client.query('BEGIN');

            // Fix EDGE-007 STEP 1: Lock the item row BEFORE reading claim status.
            // FOR UPDATE acquires an exclusive row lock on the item for the duration
            // of this transaction. Any concurrent approval on the same item will
            // BLOCK here and wait. When unblocked, it will re-read status='Resolved'
            // and exit with 409 — preventing double-resolution.
            //
            // We look up via the claim so we can get both item and claim data atomically.
            const claimResult = await client.query<ClaimRow & {
                item_reporter_email: string;
                item_name: string;
                item_status: string;
            }>(
                `SELECT c.*, i.reporter_email as item_reporter_email,
                        i.item as item_name, i.status as item_status
                 FROM claims c
                 JOIN items i ON c.item_id = i.id
                 WHERE c.id = $1
                 FOR UPDATE OF i`, // Lock item row exclusively — prevents concurrent approval race (EDGE-007)
                [claimId]
            );

            if (claimResult.rows.length === 0) {
                await client.query('ROLLBACK');
                res.status(404).json({ error: 'Claim not found' });
                return;
            }

            const claim = claimResult.rows[0];

            // Fix EDGE-007 STEP 2: Re-check item status AFTER acquiring the lock.
            // If another transaction approved while we waited, item_status is now
            // 'Resolved' — we exit gracefully instead of double-resolving.
            if (claim.item_status !== 'Open') {
                await client.query('ROLLBACK');
                res.status(409).json({
                    error: 'This item is no longer open for resolution',
                    currentStatus: claim.item_status,
                });
                return;
            }

            if (claim.item_reporter_email !== user.email) {
                await client.query('ROLLBACK');
                res.status(403).json({ error: 'Only the item poster can manage claims' });
                return;
            }

            if (claim.status !== 'pending') {
                await client.query('ROLLBACK');
                res.status(400).json({ error: 'Claim has already been resolved' });
                return;
            }

            // 2. Update claim status
            const updatedClaim = await client.query<ClaimRow>(
                `UPDATE claims SET status = $1, resolved_at = NOW() WHERE id = $2 RETURNING *`,
                [status, claimId]
            );

            if (status === 'approved') {
                // 3a. Resolve the item
                await client.query(
                    `UPDATE items SET status = 'Resolved', resolved_by_email = $1, resolved_at = NOW() WHERE id = $2`,
                    [claim.claimant_email, claim.item_id]
                );

                // 3b. Reject all other pending claims for this item
                await client.query(
                    `UPDATE claims SET status = 'rejected', resolved_at = NOW()
                     WHERE item_id = $1 AND id != $2 AND status = 'pending'`,
                    [claim.item_id, claimId]
                );

                // 3c. Audit Log: Claim Approved
                await client.query(
                    `INSERT INTO audit_log
                     (action, table_name, record_id, old_value, new_value, performed_by)
                     VALUES
                     ('CLAIM_APPROVED', 'claims', $1, '{"status": "pending"}',
                     jsonb_build_object('status', 'approved', 'item_id', $2), $3)`,
                    [claimId, claim.item_id, user.uid]
                );

                // Prepare email payload — sent AFTER COMMIT (outside lock)
                approvedEmailPayload = {
                    recipientEmail: claim.claimant_email,
                    itemName: claim.item_name,
                    resolvedBy: user.email,
                };

            } else {
                // 4a. Fetch claimant and item details for rejection email (inside txn,
                //     while we have the connection, but BEFORE COMMIT)
                try {
                    const [claimantResult, itemResult] = await Promise.all([
                        client.query<{ display_name: string; email: string }>(
                            'SELECT display_name, email FROM users WHERE uid = $1',
                            [claim.claimant_uid]
                        ),
                        client.query<{ item: string; category: string; happened_at: Date }>(
                            'SELECT item, category, happened_at FROM items WHERE id = $1',
                            [claim.item_id]
                        )
                    ]);

                    if (claimantResult.rows.length > 0 && itemResult.rows.length > 0) {
                        const claimant = claimantResult.rows[0];
                        const itemDetail = itemResult.rows[0];
                        // Store payload — email sent AFTER COMMIT
                        rejectionPayload = {
                            recipientEmail: claimant.email,
                            claimantName: claimant.display_name || claimant.email.split('@')[0],
                            itemTitle: itemDetail.item,
                            itemCategory: itemDetail.category,
                            happenedAt: itemDetail.happened_at.toDateString(),
                            claimMessage: claim.message,
                        };
                    }
                } catch (err) {
                    console.error('[Claims Rejection Notif] Data fetch failed:', err);
                    Sentry.captureException(err);
                }

                // 4b. Audit Log: Claim Rejected
                await client.query(
                    `INSERT INTO audit_log
                     (action, table_name, record_id, old_value, new_value, performed_by)
                     VALUES
                     ('CLAIM_REJECTED', 'claims', $1, '{"status": "pending"}',
                     jsonb_build_object('status', 'rejected', 'item_id', $2), $3)`,
                    [claimId, claim.item_id, user.uid]
                );
            }

            // COMMIT — releases the FOR UPDATE row lock on the item
            await client.query('COMMIT');

            // Fix EDGE-007: Email enqueue AFTER COMMIT — lock released before Redis call.
            // If email fails, the DB state is already correct. Do not let email block response.
            if (approvedEmailPayload) {
                enqueueEmail('resolved', approvedEmailPayload)
                    .catch(err => console.error('[Claims Approval Email] Failed:', err));
            }
            if (rejectionPayload) {
                const { sendClaimRejectedEmail } = await import('../services/email');
                sendClaimRejectedEmail(rejectionPayload)
                    .catch(err => {
                        console.error('[Claims Rejection Email] Failed to enqueue:', err);
                        Sentry.captureException(err);
                    });
            }

            res.json({ status: 'success', data: toClaim(updatedClaim.rows[0]) });

        } catch (err) {
            await client.query('ROLLBACK');
            console.error('[PATCH /api/claims/:id]', err);
            Sentry.captureException(err);
            res.status(500).json({ error: 'Failed to update claim' });
        } finally {
            client.release();  // ALWAYS release — even on error
        }
    }
);

// ─── GET /api/users/me/claims — LIST_MY_CLAIMS ──────────────────────────────────
router.get(
    '/me',
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
        try {
            const result = await query<ClaimRow & { item_name: string; item_image: string }>(
                `SELECT c.*, i.item as item_name, i.image_url as item_image
         FROM claims c
         JOIN items i ON c.item_id = i.id
         WHERE c.claimant_uid = $1
         ORDER BY c.created_at DESC`,
                [req.user!.uid]
            );

            res.json({
                status: 'success',
                data: result.rows.map(row => ({
                    ...toClaim(row),
                    item_name: row.item_name,
                    item_image: row.item_image,
                }))
            });
        } catch (err) {
            console.error('[GET /api/users/me/claims]', err);
            res.status(500).json({ error: 'Failed to fetch your claims' });
        }
    }
);

export default router;
