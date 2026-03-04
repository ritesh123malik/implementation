import sgMail from '@sendgrid/mail';
import { config } from '../config';
import { escapeHtml, escapeSafeUrl } from '../utils/escapeHtml';

// Configure SendGrid if API key is present; otherwise log a warning and use console fallback
if (config.SENDGRID_API_KEY) {
  sgMail.setApiKey(config.SENDGRID_API_KEY);
  console.log('✅ SendGrid email service configured');
} else {
  console.warn('⚠️  SENDGRID_API_KEY not set — emails will be logged to console only (dev mode)');
}

// ─── Template Builders ────────────────────────────────────────────────────────

function baseTemplate(content: string): string {
  return `
    <!DOCTYPE html>
    <html><head><meta charset="UTF-8">
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f8fafc; margin: 0; padding: 0; }
      .container { max-width: 580px; margin: 40px auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); }
      .header { background: linear-gradient(135deg, #6366f1, #a855f7); padding: 32px 40px; color: white; }
      .header h1 { margin: 0; font-size: 22px; font-weight: 700; }
      .header p { margin: 6px 0 0; opacity: 0.85; font-size: 13px; }
      .body { padding: 32px 40px; color: #334155; }
      .body p { line-height: 1.7; margin: 0 0 16px; }
      .tag { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; text-transform: uppercase; }
      .tag-lost { background: #fee2e2; color: #dc2626; }
      .tag-found { background: #dcfce7; color: #16a34a; }
      .detail-box { background: #f1f5f9; border-radius: 10px; padding: 16px 20px; margin: 20px 0; font-size: 14px; }
      .detail-box strong { color: #0f172a; }
      .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 40px; font-size: 12px; color: #94a3b8; text-align: center; }
      .btn { display: inline-block; margin-top: 12px; padding: 12px 28px; background: #6366f1; color: white !important; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 14px; }
    </style>
    </head>
    <body><div class="container">${content}</div></body></html>
  `;
}

// ─── Exported types (used by emailQueue.ts) ──────────────────────────────────

/** Union payload type for enqueueing any single-recipient email. */
export type EmailJobPayload =
  | ReportConfirmationData
  | ItemResolvedData
  | ClaimReceivedData
  | ClaimRejectedData;

/** Payload for a single broadcast chunk (50 recipients max). */
export interface BroadcastChunkPayload {
  recipients: string[];
  subject: string;
  message: string;
  sentBy: string;
  chunkIndex: number;
  totalChunks: number;
}

// ─── Template: Report Confirmation ────────────────────────────────────────────

interface ReportConfirmationData {
  recipientEmail: string;
  itemName: string;
  itemType: 'Lost' | 'Found';
  description: string;
  reportDate: string;
}

export function buildReportConfirmationEmail(data: ReportConfirmationData) {
  // Fix NOTIF-013: all user-provided fields escaped before HTML interpolation
  const itemName = escapeHtml(data.itemName);
  const itemType = escapeHtml(data.itemType);
  const description = escapeHtml(data.description);
  const reportDate = escapeHtml(data.reportDate);
  const tagClass = data.itemType === 'Lost' ? 'tag-lost' : 'tag-found';

  const html = baseTemplate(`
    <div class="header">
      <h1>LNMIIT Lost &amp; Found</h1>
      <p>Your report has been received ✅</p>
    </div>
    <div class="body">
      <p>Hi there,</p>
      <p>We've logged your report on the LNMIIT portal. Here's a summary:</p>
      <div class="detail-box">
        <span class="tag ${tagClass}">${itemType}</span>
        <br><br>
        <strong>Item:</strong> ${itemName}<br>
        <strong>Description:</strong> ${description}<br>
        <strong>Reported on:</strong> ${reportDate}
      </div>
      <p>If someone finds your item (or if you find the owner), you'll be contacted at this email address. You can also check the <strong>Live Feed</strong> tab on the portal any time.</p>
      <p>Stay hopeful! 🤞</p>
    </div>
    <div class="footer">LNMIIT Lost &amp; Found Portal • Automatic notification — do not reply</div>
  `);

  return {
    to: data.recipientEmail,
    from: { email: config.EMAIL_FROM, name: config.EMAIL_FROM_NAME },
    subject: `[LNMIIT L&F] Report received: ${data.itemName}`,
    html,
    text: `Your ${data.itemType} report for "${data.itemName}" has been logged. Description: ${data.description}`,
  };
}

// ─── Template: Item Resolved ─────────────────────────────────────────────────

interface ItemResolvedData {
  recipientEmail: string;
  itemName: string;
  resolvedBy: string;
}

export function buildItemResolvedEmail(data: ItemResolvedData) {
  // Fix NOTIF-013: escape user-controlled fields before HTML interpolation
  const itemName = escapeHtml(data.itemName);
  const resolvedBy = escapeHtml(data.resolvedBy);   // email address — still escape

  const html = baseTemplate(`
    <div class="header">
      <h1>LNMIIT Lost &amp; Found</h1>
      <p>Great news — your report has been resolved! 🎉</p>
    </div>
    <div class="body">
      <p>Hi there,</p>
      <p>An administrator has marked your report as <strong>Resolved</strong>:</p>
      <div class="detail-box">
        <strong>Item:</strong> ${itemName}<br>
        <strong>Resolved by:</strong> Campus Admin
      </div>
      <p>If you have not yet recovered your item, please contact campus support or the admin at <a href="mailto:${resolvedBy}">${resolvedBy}</a>.</p>
      <p>Thank you for using the LNMIIT Lost &amp; Found portal!</p>
    </div>
    <div class="footer">LNMIIT Lost &amp; Found Portal • Automatic notification — do not reply</div>
  `);

  return {
    to: data.recipientEmail,
    from: { email: config.EMAIL_FROM, name: config.EMAIL_FROM_NAME },
    subject: `[LNMIIT L&F] Resolved: ${data.itemName}`,
    html,
    text: `Your report for "${data.itemName}" has been marked as resolved by a campus admin.`,
  };
}

// ─── Template: Claim Received ────────────────────────────────────────────────

interface ClaimReceivedData {
  recipientEmail: string;
  itemName: string;
  claimantEmail: string;
  message: string;
}

export function buildClaimReceivedEmail(data: ClaimReceivedData) {
  // Fix NOTIF-013: escape claimantEmail and message — both are user-provided
  const itemName = escapeHtml(data.itemName);
  const claimantEmail = escapeHtml(data.claimantEmail);
  const message = escapeHtml(data.message);

  const html = baseTemplate(`
    <div class="header">
      <h1>LNMIIT Lost &amp; Found</h1>
      <p>Someone has claimed your item! 🔍</p>
    </div>
    <div class="body">
      <p>Hi there,</p>
      <p>A user has submitted a claim for your item <strong>&ldquo;${itemName}&rdquo;</strong>.</p>
      <div class="detail-box">
        <strong>Claimant:</strong> ${claimantEmail}<br>
        <strong>Message:</strong> ${message}
      </div>
      <p>Please log in to the portal to review this claim and verify proof of ownership.</p>
      <p>If you approve the claim, the item will be marked as resolved.</p>
    </div>
    <div class="footer">LNMIIT Lost &amp; Found Portal • Automatic notification — do not reply</div>
  `);

  return {
    to: data.recipientEmail,
    from: { email: config.EMAIL_FROM, name: config.EMAIL_FROM_NAME },
    subject: `[LNMIIT L&F] Item claimed: ${data.itemName}`,
    html,
    text: `A claim has been submitted for your item "${data.itemName}" by ${data.claimantEmail}. Message: ${data.message}`,
  };
}

// ─── Template: Claim Rejected ────────────────────────────────────────────────

interface ClaimRejectedData {
  recipientEmail: string;
  claimantName: string;
  itemTitle: string;
  itemCategory: string;
  happenedAt: string;
  claimMessage: string;
  portalUrl?: string;
}

export function buildClaimRejectedEmail(data: ClaimRejectedData) {
  // Fix NOTIF-013: escape all user-provided fields
  // claimantName, itemTitle, itemCategory, happenedAt, claimMessage are all user-sourced
  const claimantName = escapeHtml(data.claimantName);
  const itemTitle = escapeHtml(data.itemTitle);
  const itemCategory = escapeHtml(data.itemCategory);
  const happenedAt = escapeHtml(data.happenedAt);
  const claimMessage = escapeHtml(data.claimMessage);
  const pUrl = escapeSafeUrl(data.portalUrl || config.FRONTEND_URL || 'https://lnmiit-lostandfound.in');

  const html = baseTemplate(`
    <div class="header">
      <h1>LNMIIT Lost &amp; Found</h1>
      <p>Update on your claim — ${itemTitle}</p>
    </div>
    <div class="body">
      <p>Hi ${claimantName},</p>
      <p>Your claim for the ${itemCategory.toLowerCase()} item <strong>&ldquo;${itemTitle}&rdquo;</strong> (reported on ${happenedAt}) was not approved.</p>
      <div class="detail-box">
        <strong>Your original message:</strong><br>
        <em>&ldquo;${claimMessage}&rdquo;</em>
      </div>
      <p>The item owner reviewed your claim and selected a different match. This may mean another user provided stronger proof of ownership.</p>
      <p>If you believe this is an error, please contact the item poster directly or reach out to campus admin.</p>
      <a href="${pUrl}" class="btn">Return to Portal</a>
    </div>
    <div class="footer">LNMIIT Lost &amp; Found Portal • Automatic notification — do not reply</div>
  `);

  return {
    to: data.recipientEmail,
    from: { email: config.EMAIL_FROM, name: config.EMAIL_FROM_NAME },
    subject: `Update on your claim — ${data.itemTitle}`,
    html,
    text: `Your claim for "${data.itemTitle}" was not approved. The owner selected a different match.`,
  };
}

// ─── Template: Broadcast ──────────────────────────────────────────────────────

interface BroadcastData {
  recipientEmails: string[];
  subject: string;
  message: string;
  sentBy: string;
}

// ─── Core Send Function ───────────────────────────────────────────────────────

type MailPayload = {
  to: string | string[];
  from: { email: string; name: string };
  subject: string;
  html: string;
  text: string;
};

async function sendEmail(payload: MailPayload): Promise<void> {
  if (!config.SENDGRID_API_KEY) {
    // Dev fallback — print to console
    console.log('\n📧 [EMAIL WOULD BE SENT]');
    console.log('  To:', payload.to);
    console.log('  Subject:', payload.subject);
    console.log('  Text:', payload.text);
    return;
  }

  try {
    await sgMail.send(payload as Parameters<typeof sgMail.send>[0]);
  } catch (err) {
    console.error('[Email] SendGrid error:', err);
    // Don't throw — email failure should not break the API response
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function sendReportConfirmation(data: ReportConfirmationData): Promise<void> {
  await sendEmail(buildReportConfirmationEmail(data));
}

export async function sendItemResolvedEmail(data: ItemResolvedData): Promise<void> {
  await sendEmail(buildItemResolvedEmail(data));
}

export async function sendClaimReceivedEmail(data: ClaimReceivedData): Promise<void> {
  await sendEmail(buildClaimReceivedEmail(data));
}

/**
 * sendClaimRejectedEmail
 * High-level wrapper that enqueues the rejection email.
 * This ensures the API response remains fast.
 */
export async function sendClaimRejectedEmail(data: ClaimRejectedData): Promise<void> {
  // Use dynamic import to avoid circular dependency with emailQueue.ts
  const { enqueueEmail } = await import('./emailQueue');
  await enqueueEmail('rejected', data);
}

/**
 * deliverClaimRejectedEmail
 * Low-level function that actually sends the rejection email via SendGrid.
 * Called by the BullMQ worker.
 */
export async function deliverClaimRejectedEmail(data: ClaimRejectedData): Promise<void> {
  await sendEmail(buildClaimRejectedEmail(data));
}

/**
 * Batch-send broadcast to all recipients in chunks of 50.
 * SendGrid supports up to 1000 recipients per call, but chunking prevents
 * a single failed send from killing the whole blast.
 *
 * Fix NOTIF-013: message is already sanitized via Zod broadcastSchema
 * before being stored; we additionally escape for HTML safety here.
 */
export async function sendBroadcastEmail(data: BroadcastData): Promise<number> {
  const { recipientEmails, subject, message, sentBy } = data;
  // Fix NOTIF-013: escape admin-provided message and sentBy before HTML injection
  // Defense in depth — even compromised admin accounts cannot inject HTML
  const safeMessage = escapeHtml(message);
  const safeSentBy = escapeHtml(sentBy);

  const html = baseTemplate(`
    <div class="header">
      <h1>LNMIIT Lost &amp; Found</h1>
      <p>Campus-wide announcement from the admin team</p>
    </div>
    <div class="body">
      <p>${safeMessage.replace(/\n/g, '<br>')}</p>
    </div>
    <div class="footer">Sent by campus admin • LNMIIT Lost &amp; Found Portal<br>
    To stop receiving these, contact <a href="mailto:${safeSentBy}">${safeSentBy}</a></div>
  `);

  const CHUNK_SIZE = 50;
  let sent = 0;

  for (let i = 0; i < recipientEmails.length; i += CHUNK_SIZE) {
    const chunk = recipientEmails.slice(i, i + CHUNK_SIZE);
    await sendEmail({
      to: chunk,
      from: { email: config.EMAIL_FROM, name: config.EMAIL_FROM_NAME },
      subject,
      html,
      text: message,
    });
    sent += chunk.length;
    // Small delay between batches to stay within SendGrid rate limits
    if (i + CHUNK_SIZE < recipientEmails.length) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  return sent;
}

/**
 * sendBroadcastChunk
 * Send one pre-chunked batch of broadcast recipients.
 * Called by the BullMQ broadcast worker — queue controls chunking + stagger.
 *
 * Fix NOTIF-013: escape message and sentBy before HTML interpolation.
 */
export async function sendBroadcastChunk(data: BroadcastChunkPayload): Promise<void> {
  const { recipients, subject, message, sentBy, chunkIndex, totalChunks } = data;
  // Fix NOTIF-013: escape admin-provided fields — defense in depth
  const safeMessage = escapeHtml(message);
  const safeSentBy = escapeHtml(sentBy);

  const html = baseTemplate(`
    <div class="header"><h1>LNMIIT Lost &amp; Found</h1><p>Campus-wide announcement</p></div>
    <div class="body"><p>${safeMessage.replace(/\n/g, '<br>')}</p></div>
    <div class="footer">Sent by campus admin &bull; LNMIIT Lost &amp; Found Portal<br>
    Contact <a href="mailto:${safeSentBy}">${safeSentBy}</a> to unsubscribe.</div>
  `);
  await sendEmail({
    to: recipients,
    from: { email: config.EMAIL_FROM, name: config.EMAIL_FROM_NAME },
    subject, html, text: message,
  });
  console.info(`[Broadcast] Chunk ${chunkIndex + 1}/${totalChunks} sent (${recipients.length} recipients)`);
}
