import { Response, NextFunction, RequestHandler } from 'express';
import { firebaseAuth } from '../firebase';
import { AuthenticatedRequest } from '../types';


/**
 * verifyToken
 *
 * Stage 1 of the auth pipeline.
 *
 * Extracts and cryptographically verifies the Firebase ID token from the
 * Authorization: Bearer header using Firebase Admin SDK.
 *
 * checkRevoked: true — detects tokens from users who have been explicitly
 * revoked via revokeRefreshTokens(). Without this, a stolen token remains
 * valid for up to 1 hour after revocation.
 *
 * On success: attaches req.firebaseToken (DecodedIdToken) for mapRole.
 * On failure: returns 401. Never calls next().
 */
export const verifyToken: RequestHandler = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authorization header missing or malformed. Expected: Bearer <firebase_id_token>',
    });
    return;
  }

  const token = authHeader.split('Bearer ')[1].trim();

  if (!token) {
    res.status(401).json({ error: 'Bearer token is empty.' });
    return;
  }

  try {
    // checkRevoked: true — verifies token hasn't been revoked server-side
    const decoded = await firebaseAuth.verifyIdToken(token, /* checkRevoked */ true);
    req.firebaseToken = decoded;
    next();
  } catch (err: unknown) {
    const code = (err as { code?: string }).code ?? '';

    if (code === 'auth/id-token-revoked') {
      res.status(401).json({
        error: 'Session has been revoked. Please log in again.',
      });
      return;
    }

    if (code === 'auth/id-token-expired') {
      res.status(401).json({
        error: 'Token expired. Please refresh and try again.',
      });
      return;
    }

    if (code === 'auth/argument-error' || code === 'auth/invalid-id-token') {
      res.status(401).json({ error: 'Invalid token format.' });
      return;
    }

    // Unknown Firebase error
    const message = err instanceof Error ? err.message : 'Token verification failed';
    res.status(401).json({ error: message });
  }
};
