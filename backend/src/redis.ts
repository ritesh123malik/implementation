import { createClient, RedisClientType } from 'redis';
import { config } from './config';

let client: RedisClientType | null = null;
let isConfigured = false;

/**
 * getRedisClient()
 * Returns a lazily-initialized, shared Redis client.
 * Falls back to null if Redis is unavailable.
 */
export async function getRedisClient(): Promise<RedisClientType | null> {
  if (client) return client;
  if (isConfigured) return null; // already tried and failed

  try {
    const newClient = createClient({ url: config.REDIS_URL });
    newClient.on('error', (err) => console.warn('[Redis] Error:', err.message));
    await newClient.connect();
    client = newClient as RedisClientType;
    console.log('✅ Redis shared client connected');
    return client;
  } catch (err) {
    console.warn('[Redis] Connection failed — certain features (idempotency, rate limit persistence) will be disabled/in-memory.');
    isConfigured = true;
    return null;
  }
}
