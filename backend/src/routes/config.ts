/**
 * GET /api/config
 *
 * Returns public runtime configuration for the frontend.
 * Intentionally placed BEFORE the auth middleware so Sentry can be
 * initialized on the login/landing page before a user signs in.
 *
 * Only safe, non-secret values are returned:
 *   - sentryDsn  : Sentry DSN (safe to be public — events are rate-limited)
 *   - environment: NODE_ENV string ('development' | 'production')
 *
 * NEVER add API keys, secrets, or internal config here.
 */

import { Router } from 'express';
import { config } from '../config';

const router = Router();

router.get('/', (_req, res): void => {
  res.setHeader('Cache-Control', 'public, max-age=300'); // cache 5 min — rarely changes
  res.json({
    sentryDsn: config.SENTRY_DSN ?? null,
    environment: config.NODE_ENV,
  });
});

export default router;
