import { Response, NextFunction, RequestHandler } from 'express';
import { query } from '../db';
import { config } from '../config';
import { AuthenticatedRequest, UserRow } from '../types';

/**
 * mapRole
 *
 * Stage 2 of the auth pipeline. Runs after verifyToken.
 *
 * Responsibilities:
 *   1. Domain enforcement — only @lnmiit.ac.in (or whitelisted admin emails)
 *   2. DB upsert — creates user row on first visit, updates last_seen_at
 *   3. Role read — reads is_admin and is_banned from PostgreSQL (NOT from token)
 *   4. Ban check — 403 for banned users before any route runs
 *   5. Populates req.user with { uid, email, role, is_admin }
 *
 * ANTI-SPOOFING: is_admin is read exclusively from the DB.
 * req.body.adminEmail / any client header is NEVER used for authorization.
 */
export const mapRole: RequestHandler = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const token = req.firebaseToken;

  if (!token?.email) {
    res.status(401).json({ error: 'Token contains no email claim.' });
    return;
  }

  const email = token.email.toLowerCase().trim();
  const uid = token.uid;

  // ── 1. Domain enforcement ─────────────────────────────────────────────────
  const isAdminEmail = config.ADMIN_EMAILS.includes(email);
  const isAllowedDomain = email.endsWith(`@${config.ALLOWED_DOMAIN}`);

  if (!isAdminEmail && !isAllowedDomain) {
    res.status(403).json({
      error: `Access restricted to @${config.ALLOWED_DOMAIN} accounts.`,
    });
    return;
  }

  // ── 2+3. Atomic upsert + role read in a single round-trip ─────────────────
  try {
    const { rows } = await query<UserRow>(
      `INSERT INTO users (email, firebase_uid, last_seen_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (email) DO UPDATE
         SET firebase_uid  = EXCLUDED.firebase_uid,
             last_seen_at  = NOW()
       RETURNING email, firebase_uid, is_admin, is_banned`,
      [email, uid]
    );

    const dbUser = rows[0];

    // ── 4. Ban check (before attaching req.user) ───────────────────────────
    if (dbUser?.is_banned) {
      res.status(403).json({ error: 'Your account has been suspended. Contact admin.' });
      return;
    }

    // ── 5. Attach fully-resolved user to request ───────────────────────────
    req.user = {
      uid,
      email,
      is_admin: dbUser?.is_admin ?? false,
      role: dbUser?.is_admin ? 'admin' : 'student',
    };

    next();
  } catch (err) {
    console.error('[mapRole] DB error during upsert:', err);
    res.status(500).json({ error: 'Auth database error. Please try again.' });
  }
};
