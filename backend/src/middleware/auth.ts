import { Response, NextFunction } from 'express';
import { firebaseAuth } from '../firebase';
import { query } from '../db';
import { config } from '../config';
import { AuthenticatedRequest, UserRow } from '../types';

/**
 * verifyFirebaseToken — Express middleware
 *
 * 1. Extracts the Firebase ID Token from Authorization: Bearer <token>
 * 2. Verifies it with Firebase Admin SDK (checks signature + expiry)
 * 3. Validates the email domain (@lnmiit.ac.in or admin whitelist)
 * 4. Attaches req.user = { uid, email, is_admin } for downstream handlers
 * 5. Updates last_seen_at in the users table
 */
export async function verifyFirebaseToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or malformed Authorization header. Expected: Bearer <firebase_id_token>' });
    return;
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decodedToken = await firebaseAuth.verifyIdToken(token);
    const email = (decodedToken.email ?? '').toLowerCase();

    // Domain check — must be @lnmiit.ac.in or an explicitly whitelisted admin email
    const isAdminEmail = config.ADMIN_EMAILS.includes(email);
    const isAllowedDomain = email.endsWith(`@${config.ALLOWED_DOMAIN}`);

    if (!isAdminEmail && !isAllowedDomain) {
      res.status(403).json({
        error: `Access restricted to @${config.ALLOWED_DOMAIN} accounts.`,
      });
      return;
    }

    // Look up or create user, check admin flag from DB
    const result = await query<UserRow>(
      `INSERT INTO users (email, firebase_uid, last_seen_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (email) DO UPDATE 
       SET firebase_uid = $2, 
           last_seen_at = NOW(),
           deleted_at = NULL
       RETURNING *`,
      [email, decodedToken.uid]
    );

    const dbUser = result.rows[0];

    if (!dbUser) {
      res.status(500).json({ error: 'Failed to create or retrieve user' });
      return;
    }

    req.user = {
      uid: decodedToken.uid,
      email,
      is_admin: dbUser.is_admin,
      role: dbUser.is_admin ? 'admin' : 'student',
    };

    next();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Token verification failed';
    res.status(401).json({ error: `Invalid or expired token: ${message}` });
  }
}
