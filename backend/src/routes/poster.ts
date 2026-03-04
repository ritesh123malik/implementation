/**
 * poster.ts
 *
 * GET /api/items/:id/poster
 *
 * Generates a printable A4 PDF poster for a Lost/Found item report.
 * Streams the PDF directly to the response — no buffering in memory.
 *
 * Features:
 *   - Item image from Cloudinary (Cloudinary URL transform for resize)
 *   - QR code linking to the portal report page
 *   - Correct Lost (red) / Found (green) colour badge
 *   - Reporter email redacted if item is anonymous
 *
 * Auth: requires a valid Firebase token (verifyToken middleware applied globally)
 * Rate limit: applied via posterLimiter in index.ts
 */

import { Router, RequestHandler } from 'express';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import https from 'https';
import * as Sentry from '@sentry/node';
import { query } from '../db';
import { config } from '../config';

const router = Router();

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Fetch a remote image as a raw Buffer (used for Cloudinary images). */
function fetchBuffer(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', reject);
      })
      .on('error', reject);
  });
}

/**
 * Append Cloudinary URL transforms to cap the image at 600px wide,
 * convert to JPEG and auto-quality — reduces payload ~4× vs raw upload.
 */
function resizedCloudinaryUrl(url: string): string {
  return url.replace('/upload/', '/upload/w_600,h_600,c_limit,f_jpg,q_auto/');
}

/** Convert mm to PDF points (1 mm = 2.8346 pt). */
const mm = (v: number) => v * 2.8346;

// ─── Colour palette ───────────────────────────────────────────────────────────

const COLORS = {
  headerBg: '#1a237e',  // deep indigo
  headerText: '#ffffff',
  lost: '#c0392b',  // red badge
  found: '#27ae60',  // green badge
  accent: '#3949ab',  // section labels
  body: '#222222',
  subtext: '#555555',
  footerBg: '#eceff1',
  footerText: '#546e7a',
};

// ─── Route handler ────────────────────────────────────────────────────────────

const generatePoster: RequestHandler = async (req, res): Promise<void> => {
  const { id } = req.params;

  // ── 1. Fetch item ───────────────────────────────────────────────────────────
  let row: Record<string, unknown>;
  try {
    const result = await query<Record<string, unknown>>(
      `SELECT v.*, i.id AS item_uuid
       FROM v_items_compat v
       JOIN items i ON i.row_seq = v."rowIndex"
       WHERE i.id = $1 OR i.row_seq::TEXT = $1`,
      [id]
    );
    if (!result.rows[0]) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }
    row = result.rows[0];
  } catch (err) {
    Sentry.captureException(err);
    res.status(500).json({ error: 'Failed to fetch item' });
    return;
  }

  // ── 2. Prepare assets ───────────────────────────────────────────────────────
  const itemType = String(row['type'] ?? 'Lost');
  const itemName = String(row['item'] ?? 'Unknown item');
  const desc = String(row['desc'] ?? '');
  const email = String(row['email'] ?? '');
  const imageUrl = row['image'] ? String(row['image']) : null;
  const rowSeq = Number(row['rowIndex']);
  const isAnon = desc.includes('[ANONYMOUS]');
  const reportDate = row['date'] instanceof Date
    ? (row['date'] as Date).toLocaleDateString('en-IN', { dateStyle: 'long' })
    : String(row['date'] ?? '');

  const portalUrl = `${config.FRONTEND_URL}?item=${rowSeq}`;

  // Build assets in parallel — QR + optional item image
  let qrBuffer: Buffer;
  let imageBuffer: Buffer | null = null;

  try {
    [qrBuffer, imageBuffer] = await Promise.all([
      QRCode.toBuffer(portalUrl, { width: 200, margin: 1, color: { dark: '#1a237e' } }),
      imageUrl ? fetchBuffer(resizedCloudinaryUrl(imageUrl)).catch(() => null) : Promise.resolve(null),
    ]);
  } catch (err) {
    Sentry.captureException(err);
    res.status(500).json({ error: 'Failed to generate poster assets' });
    return;
  }

  // ── 3. Stream PDF ───────────────────────────────────────────────────────────
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="lnf-${rowSeq}-${itemType.toLowerCase()}.pdf"`
  );

  const doc = new PDFDocument({ size: 'A4', margin: 0, autoFirstPage: true });
  doc.pipe(res);

  const pageW = doc.page.width;   // 595 pt  (A4)
  const pageH = doc.page.height;  // 842 pt  (A4)
  const pad = mm(15);           // 15 mm side padding

  // ── Header band ─────────────────────────────────────────────────────────────
  const headerH = mm(30);
  doc.rect(0, 0, pageW, headerH).fill(COLORS.headerBg);

  doc.fillColor(COLORS.headerText)
    .fontSize(20).font('Helvetica-Bold')
    .text('LNMIIT LOST & FOUND', pad, mm(8), { align: 'left', width: pageW - pad * 2 });

  doc.fontSize(10).font('Helvetica')
    .text('campus.lnmiit.ac.in/lostandfound', pad, mm(21), { align: 'left' });

  // ── Type badge ───────────────────────────────────────────────────────────────
  const badgeY = headerH + mm(8);
  const badgeColor = itemType === 'Lost' ? COLORS.lost : COLORS.found;
  const badgeLabel = itemType === 'Lost' ? '🔴  LOST ITEM' : '🟢  FOUND ITEM';

  doc.roundedRect(pad, badgeY, mm(60), mm(10), 3).fill(badgeColor);
  doc.fillColor('#ffffff').fontSize(12).font('Helvetica-Bold')
    .text(badgeLabel, pad + mm(3), badgeY + mm(2.5), { width: mm(55), align: 'left' });

  // ── Item name ────────────────────────────────────────────────────────────────
  const nameY = badgeY + mm(16);
  doc.fillColor(COLORS.body).fontSize(28).font('Helvetica-Bold')
    .text(itemName, pad, nameY, { width: pageW - pad * 2 - mm(55), lineGap: 2 });

  // ── Description ──────────────────────────────────────────────────────────────
  const descY = nameY + mm(22);
  doc.fillColor(COLORS.accent).fontSize(9).font('Helvetica-Bold')
    .text('DESCRIPTION', pad, descY);
  doc.fillColor(COLORS.body).fontSize(12).font('Helvetica')
    .text(
      desc.replace(/\s*Phone:\s*\d+/i, '').replace('[ANONYMOUS]', '').trim() || 'No description provided.',
      pad, descY + mm(5), { width: pageW - pad * 2 - mm(60), lineGap: 4 }
    );

  // ── Date ─────────────────────────────────────────────────────────────────────
  const dateY = descY + mm(30);
  doc.fillColor(COLORS.accent).fontSize(9).font('Helvetica-Bold')
    .text('DATE REPORTED', pad, dateY);
  doc.fillColor(COLORS.body).fontSize(12).font('Helvetica')
    .text(reportDate, pad, dateY + mm(5));

  // ── Contact email (if not anon) ───────────────────────────────────────────────
  if (!isAnon && email && email !== '[REDACTED]') {
    const contactY = dateY + mm(18);
    doc.fillColor(COLORS.accent).fontSize(9).font('Helvetica-Bold')
      .text('CONTACT', pad, contactY);
    doc.fillColor(COLORS.body).fontSize(12).font('Helvetica')
      .text(email, pad, contactY + mm(5));
  }

  // ── Item image (right column) ─────────────────────────────────────────────────
  const imgX = pageW - pad - mm(75);
  const imgY = badgeY;
  const imgSize = mm(75);

  if (imageBuffer) {
    doc.image(imageBuffer, imgX, imgY, { fit: [imgSize, imgSize], align: 'center' });
  } else {
    // Placeholder box if no image
    doc.rect(imgX, imgY, imgSize, imgSize).stroke(COLORS.subtext);
    doc.fillColor(COLORS.subtext).fontSize(10).font('Helvetica')
      .text('No image provided', imgX, imgY + imgSize / 2 - 6, { width: imgSize, align: 'center' });
  }

  // ── QR Code ───────────────────────────────────────────────────────────────────
  const qrSize = mm(45);
  const qrX = pageW - pad - qrSize;
  const qrY = imgY + imgSize + mm(5);

  doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });
  doc.fillColor(COLORS.subtext).fontSize(8).font('Helvetica')
    .text('Scan to view on portal', qrX - mm(10), qrY + qrSize + mm(2), { width: qrSize + mm(20), align: 'center' });

  // ── Divider ───────────────────────────────────────────────────────────────────
  const divY = pageH - mm(22);
  doc.moveTo(0, divY).lineTo(pageW, divY).stroke(COLORS.headerBg);

  // ── Footer band ───────────────────────────────────────────────────────────────
  doc.rect(0, divY, pageW, pageH - divY).fill(COLORS.footerBg);
  doc.fillColor(COLORS.footerText).fontSize(9).font('Helvetica')
    .text(
      `Report #${rowSeq}  ·  Generated ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}  ·  ${portalUrl}`,
      pad, divY + mm(6), { align: 'center', width: pageW - pad * 2 }
    );

  doc.end();
};

// ─── Mount ────────────────────────────────────────────────────────────────────

router.get('/:id/poster', generatePoster);

export default router;
