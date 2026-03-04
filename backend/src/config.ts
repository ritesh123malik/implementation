import { z } from 'zod';
/**
 * dotenv-safe: validates that every key in .env.example is present and non-empty in .env.
 * Fails at startup with a clear error if any required secret is missing.
 * In production (Railway/Render), no .env file is used — env vars are injected directly
 * by the platform; dotenv-safe skips loading the file if it doesn't exist.
 */
import dotenvSafe from 'dotenv-safe';

try {
  dotenvSafe.config({
    path: process.env.ENV_FILE ?? '.env',
    example: '.env.example',
    allowEmptyValues: false,
  });
} catch (err: unknown) {
  const error = err as Error;
  // Provide a clean error message instead of a stack trace
  console.error('\n❌ MISSING REQUIRED ENVIRONMENT VARIABLES:');
  console.error(error.message);

  console.error('\nEnsure all keys in .env.example are set in your .env file or platform environment.\n');
  process.exit(1);
}

const configSchema = z.object({
  PORT: z.string().default('3000').transform(Number),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_URL: z.string().url(),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  REDIS_URL: z.string().default('redis://localhost:6379'),

  FIREBASE_PROJECT_ID: z.string().min(1, 'FIREBASE_PROJECT_ID is required'),
  FIREBASE_CLIENT_EMAIL: z.string().email('FIREBASE_CLIENT_EMAIL must be a valid email'),
  FIREBASE_PRIVATE_KEY: z.string().min(1, 'FIREBASE_PRIVATE_KEY is required'),

  ADMIN_EMAILS: z.string().transform((val) =>
    val.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
  ),
  ALLOWED_DOMAIN: z.string().default('lnmiit.ac.in'),

  SENDGRID_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().email().default('noreply@lnmiit.ac.in'),
  EMAIL_FROM_NAME: z.string().default('LNMIIT Lost & Found'),

  CLOUDINARY_CLOUD_NAME: z.string().min(1, 'CLOUDINARY_CLOUD_NAME is required'),
  CLOUDINARY_API_KEY: z.string().min(1, 'CLOUDINARY_API_KEY is required'),
  CLOUDINARY_API_SECRET: z.string().min(1, 'CLOUDINARY_API_SECRET is required'),
  CLOUDINARY_UPLOAD_FOLDER: z.string().default('lostandfound'),

  GROQ_API_KEY: z.string().min(1, 'GROQ_API_KEY is required'),
  SENTRY_DSN: z.string().optional(),

  // DB Performance & Resilience
  DB_STATEMENT_TIMEOUT: z.string().default('10000').transform(Number),
  DB_POOL_MAX: z.string().default('20').transform(Number),
  DB_POOL_IDLE_TIMEOUT: z.string().default('30000').transform(Number),
  DB_POOL_CONN_TIMEOUT: z.string().default('5000').transform(Number),
  DB_SLOW_QUERY_THRESHOLD: z.string().default('2000').transform(Number),
  DB_MAX_RETRIES: z.string().default('3').transform(Number),

  // Campus Perimeter Enforcement (Default: LNMIIT Jaipur main campus)
  // Bounding box covers academic blocks, hostels, sports grounds ~1.5km × 1.5km
  // Verified via Google Maps: LNMIIT Jaipur is at ~26.84°N, 75.56°E
  // Fix PERIM-003: previous defaults (26.930–26.945°N) were incorrect and
  // would have rejected ALL real on-campus submissions.
  CAMPUS_MIN_LAT: z.string().default('26.8380').transform(Number),  // southern boundary
  CAMPUS_MAX_LAT: z.string().default('26.8520').transform(Number),  // northern boundary
  CAMPUS_MIN_LNG: z.string().default('75.5580').transform(Number),  // western boundary
  CAMPUS_MAX_LNG: z.string().default('75.5720').transform(Number),  // eastern boundary
});

const parsed = configSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  console.error(parsed.error.format());
  process.exit(1);
}

export const config = parsed.data;
export type Config = typeof config;
