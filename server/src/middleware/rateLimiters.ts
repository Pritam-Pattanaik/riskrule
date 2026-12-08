import { Request, Response, NextFunction } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { redis } from '../lib/redis';
import { logger } from '../lib/logger';
import type { AuthRequest } from './auth';

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_FALLBACK_KEYS = 10_000;
const SWEEP_INTERVAL_MS = 60_000;
const memoryBuckets = new Map<string, Bucket>();
let nextSweepAt = 0;

function hitMemoryBucket(key: string, maxRequests: number, windowMs: number): { count: number; retryAfterSec: number; limited: boolean } {
  const now = Date.now();
  if (now >= nextSweepAt) {
    for (const [k, b] of memoryBuckets) {
      if (now >= b.resetAt) memoryBuckets.delete(k);
    }
    nextSweepAt = now + SWEEP_INTERVAL_MS;
  }

  let entry = memoryBuckets.get(key);
  if (!entry) {
    if (memoryBuckets.size >= MAX_FALLBACK_KEYS) {
      const oldestKey = memoryBuckets.keys().next().value;
      if (oldestKey) memoryBuckets.delete(oldestKey);
    }
    entry = { count: 1, resetAt: now + windowMs };
    memoryBuckets.set(key, entry);
    return { count: 1, retryAfterSec: Math.ceil(windowMs / 1000), limited: false };
  }

  if (now >= entry.resetAt) {
    entry.count = 1;
    entry.resetAt = now + windowMs;
    return { count: 1, retryAfterSec: Math.ceil(windowMs / 1000), limited: false };
  }

  entry.count += 1;
  const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return { count: entry.count, retryAfterSec, limited: entry.count > maxRequests };
}

export interface RateLimiterOptions {
  prefix: string;
  maxRequests: number;
  windowMs: number;
  scope?: 'ip' | 'userOrIp';
  message?: string;
}

export function createRateLimitMiddleware({
  prefix,
  maxRequests,
  windowMs,
  scope = 'userOrIp',
  message = 'Too many requests. Please slow down and try again shortly.',
}: RateLimiterOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const ip = ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    const authReq = req as AuthRequest;
    const identity = scope === 'userOrIp' && authReq.userId ? `u:${authReq.userId}` : `ip:${ip}`;
    const bucketKey = `rl:${prefix}:${identity}`;

    try {
      if (redis.status === 'ready') {
        const current = await redis.incr(bucketKey);
        if (current === 1) {
          await redis.pexpire(bucketKey, windowMs);
        }
        if (current > maxRequests) {
          const ttl = await redis.pttl(bucketKey);
          const retrySec = Math.max(1, Math.ceil((ttl > 0 ? ttl : windowMs) / 1000));
          res.set('Retry-After', String(retrySec));
          res.status(429).json({ error: message, retryAfterSeconds: retrySec });
          return;
        }
        next();
        return;
      }
      const fallback = hitMemoryBucket(bucketKey, maxRequests, windowMs);
      if (fallback.limited) {
        res.set('Retry-After', String(fallback.retryAfterSec));
        res.status(429).json({ error: message, retryAfterSeconds: fallback.retryAfterSec });
        return;
      }
      next();
    } catch {
      try {
        const fallback = hitMemoryBucket(bucketKey, maxRequests, windowMs);
        if (fallback.limited) {
          res.set('Retry-After', String(fallback.retryAfterSec));
          res.status(429).json({ error: message, retryAfterSeconds: fallback.retryAfterSec });
          return;
        }
        next();
      } catch (innerErr: any) {
        logger.error(`[RateLimit:${prefix}] Limiter failure`, { error: innerErr?.message });
        res.status(503).json({ error: 'Rate limit service temporarily unavailable.' });
      }
    }
  };
}

export const globalApiLimiter = createRateLimitMiddleware({
  prefix: 'global',
  maxRequests: 300,
  windowMs: 60_000,
  scope: 'ip',
  message: 'Too many requests from this network. Please wait a minute.',
});

export const aiBurstLimiter = createRateLimitMiddleware({
  prefix: 'ai-aux',
  maxRequests: 20,
  windowMs: 60_000,
  scope: 'userOrIp',
  message: 'Too many AI requests. Please wait a moment before trying again.',
});

export const voiceRateLimiter = createRateLimitMiddleware({
  prefix: 'voice',
  maxRequests: 20,
  windowMs: 60_000,
  scope: 'userOrIp',
  message: 'Voice request rate limit reached. Please wait a minute.',
});

export const brokerRateLimiter = createRateLimitMiddleware({
  prefix: 'broker',
  maxRequests: 15,
  windowMs: 60_000,
  scope: 'userOrIp',
  message: 'Too many broker sync or connection requests. Please wait a minute.',
});

export const paymentRateLimiter = createRateLimitMiddleware({
  prefix: 'payment',
  maxRequests: 15,
  windowMs: 60_000,
  scope: 'userOrIp',
  message: 'Too many payment attempts. Please wait a minute before retrying.',
});

export const vaultRateLimiter = createRateLimitMiddleware({
  prefix: 'vault',
  maxRequests: 25,
  windowMs: 60_000,
  scope: 'userOrIp',
  message: 'Too many vault upload requests. Please wait a minute.',
});

export const adminRateLimiter = createRateLimitMiddleware({
  prefix: 'admin',
  maxRequests: 60,
  windowMs: 60_000,
  scope: 'userOrIp',
  message: 'Admin API rate limit reached. Please pause briefly.',
});
