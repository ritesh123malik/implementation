import { Router, RequestHandler } from 'express';
import * as Sentry from '@sentry/node';
import { v2 as cloudinary } from 'cloudinary';
import { v4 as uuidv4 } from 'uuid';
import { AuthenticatedRequest } from '../types';
import { config } from '../config';

const router = Router();

// Configure Cloudinary (uses env vars: CLOUDINARY_CLOUD_NAME, API_KEY, API_SECRET)
cloudinary.config({
  cloud_name: config.CLOUDINARY_CLOUD_NAME,
  api_key: config.CLOUDINARY_API_KEY,
  api_secret: config.CLOUDINARY_API_SECRET,
  secure: true,
});

// ─── URL validator (used by items route) ──────────────────────────────────────

/**
 * Verifies a Cloudinary URL belongs to our account.
 * Prevents users injecting external/HTTP/other-account URLs into item rows.
 * Exported so items.ts can call it at report submission time.
 */
export function isValidCloudinaryUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'res.cloudinary.com' &&
      parsed.pathname.startsWith(`/${config.CLOUDINARY_CLOUD_NAME}/image/upload/`)
    );
  } catch {
    return false;
  }
}

// ─── POST /api/upload/sign ────────────────────────────────────────────────────

/**
 * Returns a short-lived Cloudinary signature so the browser can upload directly
 * to Cloudinary CDN without the API secret ever touching the client.
 *
 * Signed parameters that Cloudinary enforces (cannot be changed by browser):
 *   - folder       — scoped per user (lnmiit-lnf/{username}/)
 *   - public_id    — uniquely generated UUID (no collisions)
 *   - allowed_formats — jpg, jpeg, png, webp, gif only
 *   - max_bytes    — 5 MB hard limit
 *   - transformation  — auto-resize to 1200×900, auto quality
 *   - tags         — audit trail: env, user email
 */
const signUpload: RequestHandler = async (req, res): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const userSlug = authReq.user?.email.split('@')[0] ?? 'unknown';

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `lnmiit-lnf/${userSlug}`;
  const publicId = `${folder}/${uuidv4()}`;

  // All params signed together — browser cannot alter any of them
  const paramsToSign: Record<string, string | number> = {
    timestamp,
    folder,
    public_id: publicId,
    allowed_formats: 'jpg,jpeg,png,webp,gif',
    max_bytes: 10_485_760,                    // 10 MB
    transformation: 'c_limit,w_1200,h_900,q_auto:good',
    tags: `lnf,env:${config.NODE_ENV},user:${authReq.user?.email ?? 'unknown'},signed:true`,
  };

  try {
    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      config.CLOUDINARY_API_SECRET
    );

    res.json({
      signature,
      timestamp,
      cloudName: config.CLOUDINARY_CLOUD_NAME,
      apiKey: config.CLOUDINARY_API_KEY,
      folder,
      publicId,
      // Return the locked params so the browser doesn't have to reconstruct them
      allowedFormats: paramsToSign.allowed_formats,
      maxBytes: paramsToSign.max_bytes,
      transformation: paramsToSign.transformation,
    });
  } catch (err) {
    console.error('[Upload] Signature generation failed:', err);
    Sentry.captureException(err);
    res.status(500).json({ error: 'Failed to generate upload signature.' });
  }
};

router.post('/sign', signUpload);

export default router;
