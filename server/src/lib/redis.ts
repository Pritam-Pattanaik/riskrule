import Redis from 'ioredis';
import { LRUCache } from 'lru-cache';
import { logger } from './logger';

const configuredRedisUrl = process.env.REDIS_URL?.trim() || '';
const redisUrl = configuredRedisUrl || 'redis://127.0.0.1:6379';

// ─── Bounded In-Memory LRU Cache (Primary zero-cost store & Redis fallback) ───
const memoryCache = new LRUCache<string, string>({
  max: 10_000,
  ttl: 300_000,
  allowStale: false,
});

function deleteByPrefixFromMemory(prefix: string): number {
  let deleted = 0;
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
      deleted += 1;
    }
  }
  return deleted;
}
// ─────────────────────────────────────────────────────────────────────────────

export const redis = new Redis(redisUrl, {
  retryStrategy: configuredRedisUrl
    ? (times) => Math.min(times * 50, 2000)
    : () => null, // Never spin-retry localhost:6379 when zero paid Redis is configured
  maxRetriesPerRequest: configuredRedisUrl ? 1 : 0,
  enableOfflineQueue: false,
  lazyConnect: true,
});

let redisErrorLogged = false;
let isRedisAvailable = false;

redis.on('error', (err) => {
  isRedisAvailable = false;
  if (configuredRedisUrl && !redisErrorLogged) {
    logger.warn(`[Redis] Unavailable (${err.message}) — falling back to in-memory LRU caching.`);
    redisErrorLogged = true;
  }
});

redis.on('connect', () => {
  isRedisAvailable = true;
  if (redisErrorLogged) {
    logger.info('[Redis] Connected successfully');
    redisErrorLogged = false;
  }
});

// ─── Unified Cache API ────────────────────────────────────────────────────────
export const cache = {
  async get(key: string): Promise<string | null> {
    if (isRedisAvailable) {
      try {
        return await redis.get(key);
      } catch {
        return memoryCache.get(key) ?? null;
      }
    }
    return memoryCache.get(key) ?? null;
  },

  async set(key: string, value: string, defaultTtlSec = 300): Promise<void> {
    if (isRedisAvailable) {
      try {
        await redis.setex(key, defaultTtlSec, value);
        return;
      } catch { /* ignore */ }
    }
    memoryCache.set(key, value, { ttl: defaultTtlSec * 1000 });
  },

  async setex(key: string, seconds: number, value: string): Promise<void> {
    if (isRedisAvailable) {
      try {
        await redis.setex(key, seconds, value);
        return;
      } catch { /* ignore */ }
    }
    memoryCache.set(key, value, { ttl: seconds * 1000 });
  },

  async del(key: string): Promise<void> {
    if (isRedisAvailable) {
      try {
        await redis.del(key);
      } catch { /* ignore */ }
    }
    memoryCache.delete(key);
  },

  async delByPrefix(prefix: string): Promise<void> {
    deleteByPrefixFromMemory(prefix);
    if (!isRedisAvailable) return;
    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', '100');
        cursor = nextCursor;
        if (keys.length > 0) {
          await redis.del(...keys);
        }
      } while (cursor !== '0');
    } catch { /* ignore */ }
  },
};
