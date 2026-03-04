import { Pool, PoolClient } from 'pg';
import { config } from './config';
import { logger } from './utils/logger';

const dbUrl = process.env.NODE_ENV === 'test'
  ? process.env.TEST_DATABASE_URL
  : config.DATABASE_URL;

if (!dbUrl) {
  console.error('❌ FATAL: DATABASE_URL (or TEST_DATABASE_URL in test mode) is missing.');
  process.exit(1);
}

// Singleton connection pool — safe for use across all route handlers
export const pool = new Pool({
  connectionString: dbUrl,
  max: config.DB_POOL_MAX,
  idleTimeoutMillis: config.DB_POOL_IDLE_TIMEOUT,
  connectionTimeoutMillis: config.DB_POOL_CONN_TIMEOUT,
  // P1 FIX: statement-level timeout — prevents slow queries blocking pool connections
  statement_timeout: config.DB_STATEMENT_TIMEOUT,
  ssl: config.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

pool.on('error', (err: Error) => {
  logger.error(err, 'Unexpected PostgreSQL pool error');
});

pool.on('connect', (client: PoolClient) => {
  if (config.DB_STATEMENT_TIMEOUT) {
    client.query(`SET statement_timeout = ${config.DB_STATEMENT_TIMEOUT}`).catch(() => { });
  }
});

/**
 * Execute a query with retries for transient errors and slow query logging.
 */
export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<{ rows: T[]; rowCount: number | null }> {
  let attempt = 0;
  const maxRetries = config.DB_MAX_RETRIES;

  while (attempt <= maxRetries) {
    const start = Date.now();
    try {
      const result = await pool.query(text, params);
      const duration = Date.now() - start;

      // Log slow queries
      if (duration > config.DB_SLOW_QUERY_THRESHOLD) {
        logger.warn({ text: text.substring(0, 100), duration }, 'SLOW QUERY');
      } else if (config.NODE_ENV === 'development') {
        logger.debug({ text: text.substring(0, 80), duration, rows: result.rowCount }, 'DB Query');
      }

      return result as { rows: T[]; rowCount: number | null };
    } catch (err: unknown) {
      const error = err as Error & { code?: string };
      const duration = Date.now() - start;
      attempt++;

      // Check for transient errors that should be retried
      // 08000: Connection Exception, 08003: Connection does not exist, 08006: Connection failure, 40P01: Deadlock detected
      const transientErrors = ['08000', '08003', '08006', '40P01'];
      const isTransient = transientErrors.includes(error.code || '') || error.message.includes('Connection terminated');

      if (isTransient && attempt <= maxRetries) {
        const backoff = Math.pow(2, attempt) * 100; // Exponential backoff
        logger.warn({ attempt, maxRetries, duration, backoff, err: error.message }, 'DB RETRY');
        await new Promise(resolve => setTimeout(resolve, backoff));
        continue;
      }

      // Non-retryable error or exhausted retries
      logger.error({
        text: text.substring(0, 100),
        code: error.code,
        message: error.message,
        duration,
      }, 'DB QUERY ERROR');
      throw err;
    }
  }


  // Should never reach here due to the throw in catch, but for TS:
  throw new Error('Database query exhausted retries unexpectedly');
}

/**
 * Run multiple queries in a single transaction.
 * Transactions are NOT automatically retried by this wrapper because retrying
 * a transaction requires restarting the whole block, which might have side effects.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Ping the database. Used by /api/health.
 */
export async function checkDbConnection(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
