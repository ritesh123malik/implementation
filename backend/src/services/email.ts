import sgMail from '@sendgrid/mail';
import { config } from '../config';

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
  | ItemResolvedData;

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
  const { itemName, itemType, description, reportDate } = data;
  const tagClass = itemType === 'Lost' ? 'tag-lost' : 'tag-found';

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
    subject: `[LNMIIT L&F] Report received: ${itemName}`,
    html,
    text: `Your ${itemType} report for "${itemName}" has been logged. Description: ${description}`,
  };
}

// ─── Template: Item Resolved ─────────────────────────────────────────────────

interface ItemResolvedData {
  recipientEmail: string;
  itemName: string;
  resolvedBy: string;
}

export function buildItemResolvedEmail(data: ItemResolvedData) {
  const { itemName, resolvedBy } = data;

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
    subject: `[LNMIIT L&F] Resolved: ${itemName}`,
    html,
    text: `Your report for "${itemName}" has been marked as resolved by a campus admin.`,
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

/**
 * Batch-send broadcast to all recipients in chunks of 50.
 * SendGrid supports up to 1000 recipients per call, but chunking prevents
 * a single failed send from killing the whole blast.
 */
export async function sendBroadcastEmail(data: BroadcastData): Promise<number> {
  const { recipientEmails, subject, message, sentBy } = data;

  const html = baseTemplate(`
    <div class="header">
      <h1>LNMIIT Lost &amp; Found</h1>
      <p>Campus-wide announcement from the admin team</p>
    </div>
    <div class="body">
      <p>${message.replace(/\n/g, '<br>')}</p>
    </div>
    <div class="footer">Sent by campus admin • LNMIIT Lost &amp; Found Portal<br>
    To stop receiving these, contact <a href="mailto:${sentBy}">${sentBy}</a></div>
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
 */
export async function sendBroadcastChunk(data: BroadcastChunkPayload): Promise<void> {
  const { recipients, subject, message, sentBy, chunkIndex, totalChunks } = data;
  const html = baseTemplate(`
    <div class="header"><h1>LNMIIT Lost &amp; Found</h1><p>Campus-wide announcement</p></div>
    <div class="body"><p>${message.replace(/\n/g, '<br>')}</p></div>
    <div class="footer">Sent by campus admin &bull; LNMIIT Lost &amp; Found Portal<br>
    Contact <a href="mailto:${sentBy}">${sentBy}</a> to unsubscribe.</div>
  `);
  await sendEmail({
    to: recipients,
    from: { email: config.EMAIL_FROM, name: config.EMAIL_FROM_NAME },
    subject, html, text: message,
  });
  console.info(`[Broadcast] Chunk ${chunkIndex + 1}/${totalChunks} sent (${recipients.length} recipients)`);
}
