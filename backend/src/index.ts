import 'dotenv/config';
import * as Sentry from '@sentry/node';
// import { nodeProfilingIntegration } from '@sentry/profiling-node';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';

import { config } from './config';
import { pool } from './db';
import { verifyToken } from './middleware/verifyToken';
import { mapRole } from './middleware/mapRole';
import { initRateLimiters } from './middleware/rateLimiter';
import { requireAdmin } from './middleware/adminGuard';
import { initEmailQueues } from './services/emailQueue';
import { initOcrQueue } from './services/ocrQueue';
import './services/karmaWorker';
import { metricsMiddleware } from './middleware/metricsCollector';
import { logger } from './utils/logger';
import { startEmailRetryWorker } from './workers/emailRetryWorker';
import pinoHttp from 'pino-http';

// Initialize Sentry before anything else
if (config.SENTRY_DSN) {
  Sentry.init({
    dsn: config.SENTRY_DSN,
    /* integrations: [
      nodeProfilingIntegration(),
    ], */
    tracesSampleRate: 1.0,
    profilesSampleRate: 1.0,
    environment: config.NODE_ENV,
  });
  logger.info('✅ Sentry SDK initialized');
}

// Routes
import itemsRouter from './routes/items';
import resolveRouter from './routes/resolve';
import usersRouter from './routes/users';
import broadcastRouter from './routes/broadcast';
import uploadRouter from './routes/upload';
import analyticsRouter from './routes/analytics';
import authRouter from './routes/auth';
import { registerLimiter, loginLimiter } from './middleware/rateLimiter';
import healthRouter from './routes/health';
import aiRouter from './routes/ai';
import posterRouter from './routes/poster';
import adminHealthRouter from './routes/adminHealth';
import configRouter from './routes/config';
import adminItemsRouter from './routes/adminItems';
import claimsRouter from './routes/claims';

// ─── App Setup ────────────────────────────────────────────────────────────────

const app = express();

// Trust first proxy (required for correct req.ip behind Railway/Render/Nginx)
app.set('trust proxy', 1);

// ─── Security Middleware ─────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://apis.google.com", "https://*.firebaseapp.com"],
      connectSrc: ["'self'", "https://*.googleapis.com", "https://*.firebaseio.com", "https://api.groq.com", "https://api.cloudinary.com", "https://*.sentry.io"],
      imgSrc: ["'self'", "data:", "https://res.cloudinary.com", "https://lh3.googleusercontent.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
      frameSrc: ["'self'", "https://*.firebaseapp.com"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// ─── CORS ─────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (origin === config.FRONTEND_URL || config.NODE_ENV === 'development') {
        return callback(null, true);
      }
      callback(new Error(`CORS: Origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// ─── General Middleware ───────────────────────────────────────────────────────
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(pinoHttp({ logger }));

// ─── Metrics collector (global — must be before all routes) ──────────────────
app.use(metricsMiddleware);

// ─── Start Server ─────────────────────────────────────────────────────────────
async function start() {
  try {
    // 1. Verify DB connectivity with retry loop
    let connected = false;
    let retries = 5;
    while (!connected && retries > 0) {
      try {
        await pool.query('SELECT 1');
        connected = true;
        logger.info('✅ PostgreSQL connection verified');
      } catch (err) {
        retries--;
        console.warn(`⚠️ DB connection failed. Retries left: ${retries}. Error:`, (err as Error).message);
        if (retries === 0) throw err;
        await new Promise((resolve) => setTimeout(resolve, 5000)); // Wait 5s before retry
      }
    }

    // 2. Initialize rate limiters (connects to Redis — falls back to memory)
    const {
      globalIpLimiter,
      ipAuthLimiter,
      feedLimiter,
      broadcastLimiter,
      uploadLimiter,
      posterLimiter,
      aiLimiter,
      aiBurstLimiter,
    } = await initRateLimiters();


    // 3. Initialize email queue workers (Redis-backed, graceful fallback)
    await initEmailQueues();

    // 3b. Initialize OCR queue worker (Redis-backed, silently skips if unavailable)
    await initOcrQueue();

    // 3c. Karma worker is initialized on import, but we log its presence
    logger.info('✅ Karma background worker active');

    // 3d. Email retry worker (DB-backed fallback)
    startEmailRetryWorker();

    // 4. Wire middleware in order

    // DDoS floor — first, before all routes
    app.use(globalIpLimiter as express.RequestHandler);

    // Public: health check (no auth, no IP limit)
    app.use('/api/health', healthRouter);

    // Public: frontend config (Sentry DSN + env) — no auth required so Sentry
    // can be initialized before the user logs in for login-page error tracking
    app.use('/api/config', configRouter);

    // ─── Auth Routes (Lightweight for Rate Limiting) ─────────────────────────────
    // These run BEFORE global auth to allow IP-based throttling of attempts.
    app.use('/api/auth/register', registerLimiter);
    app.use('/api/auth/login', loginLimiter);
    app.use('/api/auth', authRouter);

    // Pre-auth IP brute-force limit (catches unauthenticated floods)
    app.use('/api', ipAuthLimiter as express.RequestHandler);

    // Auth pipeline: verify Firebase token → map DB role
    app.use('/api', verifyToken as express.RequestHandler);
    app.use('/api', mapRole as express.RequestHandler);

    // 4. Wire route handlers (limiters injected per-route)
    app.use('/api/items', feedLimiter as express.RequestHandler, itemsRouter);
    app.use('/api/items', posterLimiter as express.RequestHandler, posterRouter);
    app.use('/api/items', resolveRouter);
    app.use('/api/users', usersRouter);
    app.use('/api/broadcast', broadcastLimiter as express.RequestHandler, broadcastRouter);
    app.use('/api/upload', uploadLimiter as express.RequestHandler, uploadRouter);
    app.use('/api/claims', claimsRouter);
    // P1 FIX: analytics now requires admin role (was unguarded — public to any authenticated user)
    app.use('/api/analytics', requireAdmin as express.RequestHandler, analyticsRouter);
    // P1 FIX: AI chat has its own strict rate limiter + burst protection to prevent Groq API cost abuse
    app.use('/api/ai', aiBurstLimiter as express.RequestHandler, aiLimiter as express.RequestHandler, aiRouter);
    app.use('/api/admin/items', requireAdmin as express.RequestHandler, adminItemsRouter);
    app.use('/api/admin', adminHealthRouter);

    // ─── Post-Route Handlers ──────────────────────────────────────────────────────

    // Sentry error handler (must be AFTER all routes and BEFORE other error handlers)
    if (config.SENTRY_DSN) {
      Sentry.setupExpressErrorHandler(app);
    }

    // 404 Handler
    app.use((_req, res) => {
      res.status(404).json({ error: 'Route not found' });
    });

    // Global Error Handler
    app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      console.error('[Unhandled Error]', err);
      res.status(500).json({ error: 'Internal server error' });
    });

    // 5. Start listening
    app.listen(config.PORT, () => {
      console.log(`🚀 LNMIIT Lost & Found API running on port ${config.PORT}`);
      console.log(`   Environment : ${config.NODE_ENV}`);
      console.log(`   Frontend    : ${config.FRONTEND_URL}`);
      console.log(`   DB          : ${config.DATABASE_URL.replace(/:.*@/, ':***@')}`);
    });
  } catch (err) {
    console.error('❌ Startup failed:', err);
    process.exit(1);
  }
}

start();

export default app;  // exported for supertest in integration tests
