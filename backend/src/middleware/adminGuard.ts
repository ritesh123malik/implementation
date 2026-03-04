import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../types';

/**
 * requireAdmin — Express middleware (must come AFTER verifyFirebaseToken)
 *
 * Checks req.user.is_admin which was populated from the PostgreSQL users table.
 * Admin status is NOT derived from any client-provided data.
 */
export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user?.is_admin) {
    res.status(403).json({
      error: 'Admin privileges required for this action.',
    });
    return;
  }
  next();
}
