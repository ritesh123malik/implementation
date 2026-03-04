/**
 * rateLimiter.ts
 *
 * Implements the four-threat abuse protection model.
 * Exported as a factory: call `initRateLimiters()` once at server startup,
 * then destructure the returned limiters for use in route wiring.
 *
 * Limits:
 *   reportLimiter    — 10 / user / hour
 *   broadcastLimiter — 5 / user / 24 hours
 *   uploadLimiter    — 20 / user / hour
 *   feedLimiter      — 120 / user / minute
 *   ipAuthLimiter    — 30 / IP / 15 minutes (pre-auth brute force)
 *   globalIpLimiter  — 200 / IP / minute (DDoS floor)
 *
 * Keying:
 *   Per-user: SHA256(email) — stable, non-reversible, post-auth
 *   Per-IP:   req.ip — requires app.set('trust proxy', 1)
 *
 * Fallback: memory store when Redis is unavailable (graceful degradation).
 */

import rateLimit, { RateLimitRequestHandler, Options } from 'express-rate-limit';
import { Request, Response } from 'express';
import { createHash } from 'crypto';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RateLimiters {
  reportLimiter: RateLimitRequestHandler;
  broadcastLimiter: RateLimitRequestHandler;
  uploadLimiter: RateLimitRequestHandler;
  feedLimiter: RateLimitRequestHandler;
  ipAuthLimiter: RateLimitRequestHandler;
  globalIpLimiter: RateLimitRequestHandler;
  posterLimiter: RateLimitRequestHandler;
  // P1 FIX: restrict AI chat to prevent Groq API key cost-exhaustion
  aiLimiter: RateLimitRequestHandler;
  // Burst protection for AI chat
  aiBurstLimiter: RateLimitRequestHandler;
}

// ─── Redis store (optional) ───────────────────────────────────────────────────

async function tryGetRedisStore(prefix: string) {
  try {
    const { createClient } = await import('redis');
    const { RedisStore } = await import('rate-limit-redis');

    const client = createClient({
      url: process.env.REDIS_URL ?? 'redis://localhost:6379',
      socket: {
        connectTimeout: 2000,
        reconnectStrategy: false // Fail fast for stress test
      }
    });
    await client.connect();

    client.on('error', (err: Error) =>
      console.warn(`[RateLimit] Redis error on "${prefix}":`, err.message)
    );

    return new RedisStore({
      sendCommand: (...args: string[]) => client.sendCommand(args),
      prefix,
    });
  } catch {
    console.warn(`[RateLimit] Redis unavailable for "${prefix}" — falling back to memory store`);
    return undefined;
  }
}

// ─── 429 response (v1 compat contract) ───────────────────────────────────────

function make429(message: string) {
  return (_req: Request, res: Response) => {
    const retryAfter = Number(res.getHeader('Retry-After') ?? 60);
    res.status(429).json({ error: message, retryAfter });
  };
}

// ─── Per-user keying: SHA256(email) ──────────────────────────────────────────

type RequestWithUser = Request & { user?: { email: string } };

function userKey(req: Request): string {
  const email = (req as RequestWithUser).user?.email ?? req.ip ?? 'anon';
  return createHash('sha256').update(email).digest('hex');
}

// ─── Auth Limiters ───────────────────────────────────────────────────────────
// These use IP-based limiting as they run BEFORE or DURING auth.

// Synchronous limiter creation for directly exported limiters
function createLimiter(opts: Partial<Options> & { message: string }): RateLimitRequestHandler {
  const { message, ...rest } = opts;
  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    handler: make429(message),
    ...rest,
  });
}

export const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  message: 'Too many registration attempts. Please try again in an hour.',
  keyGenerator: (req) => req.ip || 'unknown-ip',
});

export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: 'Too many login attempts. Please try again in 15 minutes.',
  keyGenerator: (req) => req.ip || 'unknown-ip',
});

// ─── Limiter builder ──────────────────────────────────────────────────────────

async function buildLimiter(
  prefix: string,
  opts: Partial<Options> & { message: string }
): Promise<RateLimitRequestHandler> {
  const store = await tryGetRedisStore(prefix);
  const { message, ...rest } = opts;
  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    store,
    handler: make429(message),
    ...rest,
  });
}

// ─── Factory — called once at server startup ──────────────────────────────────

export async function initRateLimiters(): Promise<RateLimiters> {
  const [
    reportLimiter,
    broadcastLimiter,
    uploadLimiter,
    feedLimiter,
    ipAuthLimiter,
    globalIpLimiter,
    posterLimiter,
    aiLimiter,
    aiBurstLimiter,
  ] = await Promise.all([

    // Threat 1 — Report spam
    buildLimiter('rl:report:', {
      windowMs: 60 * 60 * 1000,
      max: 10,
      keyGenerator: userKey,
      message: 'Too many reports. Maximum 10 per hour.',
    }),

    // Threat 2 — Broadcast abuse
    buildLimiter('rl:broadcast:', {
      windowMs: 24 * 60 * 60 * 1000,
      max: 5,
      keyGenerator: userKey,
      message: 'Broadcast limit reached. Maximum 5 per day.',
    }),

    // Threat 3 — Upload abuse (signed URL generation)
    buildLimiter('rl:upload:', {
      windowMs: 60 * 60 * 1000,
      max: 20,
      keyGenerator: userKey,
      message: 'Upload limit reached. Maximum 20 per hour.',
    }),

    // Feed reading
    buildLimiter('rl:feed:', {
      windowMs: 60 * 1000,
      max: 120,
      keyGenerator: userKey,
      message: 'Too many requests. Please slow down.',
    }),

    // Threat 4 — Auth brute force (pre-auth, IP-keyed)
    buildLimiter('rl:ip-auth:', {
      windowMs: 15 * 60 * 1000,
      max: 30,
      keyGenerator: (req) => req.ip ?? 'unknown',
      skip: (req) => req.path === '/api/health',
      message: 'Too many requests from this network. Please wait 15 minutes.',
    }),

    // DDoS floor (IP-keyed, all routes)
    buildLimiter('rl:global:', {
      windowMs: 60 * 1000,
      max: 200,
      keyGenerator: (req) => req.ip ?? 'unknown',
      skip: (req) => req.path === '/api/health',
      message: 'Too many requests. Please try again shortly.',
    }),

    // PDF poster generation (CPU-heavy — restrict to 10/user/hour)
    buildLimiter('rl:poster:', {
      windowMs: 60 * 60 * 1000,
      max: 10,
      keyGenerator: userKey,
      message: 'Poster generation limit reached. Maximum 10 per hour.',
    }),

    // P1 FIX: AI chat — strict limit to prevent Groq API cost-exhaustion
    buildLimiter('rl:ai:', {
      windowMs: 60 * 60 * 1000,
      max: 20,
      keyGenerator: userKey,
      message: 'AI chat limit reached. Maximum 20 requests per hour.',
    }),

    // Burst protection for AI — prevent 20 requests in 1 second
    buildLimiter('rl:ai-burst:', {
      windowMs: 60 * 1000,
      max: 5,
      keyGenerator: userKey,
      message: 'AI chat burst limit reached. Maximum 5 requests per minute.',
    }),
  ]);

  console.log('✅ Rate limiters initialized');

  return {
    reportLimiter,
    broadcastLimiter,
    uploadLimiter,
    feedLimiter,
    ipAuthLimiter,
    globalIpLimiter,
    posterLimiter,
    aiLimiter,
    aiBurstLimiter,
  };
}
