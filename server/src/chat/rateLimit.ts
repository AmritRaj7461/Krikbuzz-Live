import crypto from 'node:crypto';
import { config } from '../config.js';
import { bus } from '../realtime/bus.js';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

const memoryBuckets = new Map<string, number[]>();

/**
 * Sliding-window rate limiter: max 5 messages per 10 seconds per (match, user).
 * Uses Redis sorted sets when Redis is connected so multiple API instances enforce
 * one shared limit; falls back cleanly to in-memory timestamps otherwise.
 */
export async function checkChatRateLimit(
  matchId: string,
  userId: string,
  max = config.chatRateLimitMax,
  windowMs = config.chatRateLimitWindowMs,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStart = now - windowMs;
  const key = `krikbuzz:rl:chat:${matchId}:${userId}`;

  const redis = bus.redisClient;
  if (redis) {
    try {
      const member = `${now}-${crypto.randomBytes(4).toString('hex')}`;
      const multi = redis.multi();
      multi.zremrangebyscore(key, 0, windowStart);
      multi.zcard(key);
      const pre = await multi.exec();
      const count = Number(pre?.[1]?.[1] ?? 0);

      if (count >= max) {
        const oldest = await redis.zrange(key, 0, 0, 'WITHSCORES');
        const oldestTs = oldest.length >= 2 ? Number(oldest[1]) : now;
        const retryAfterSec = Math.max(1, Math.ceil((oldestTs + windowMs - now) / 1000));
        return { allowed: false, remaining: 0, retryAfterSec };
      }

      const addMulti = redis.multi();
      addMulti.zadd(key, now, member);
      addMulti.pexpire(key, windowMs + 1000);
      await addMulti.exec();

      return { allowed: true, remaining: Math.max(0, max - (count + 1)), retryAfterSec: 0 };
    } catch {
      // fall through to local limiter on transient Redis blip
    }
  }

  // In-memory sliding window fallback
  const arr = (memoryBuckets.get(key) ?? []).filter((ts) => ts > windowStart);
  if (arr.length >= max) {
    const oldestTs = arr[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldestTs + windowMs - now) / 1000));
    memoryBuckets.set(key, arr);
    return { allowed: false, remaining: 0, retryAfterSec };
  }
  arr.push(now);
  memoryBuckets.set(key, arr);
  return { allowed: true, remaining: Math.max(0, max - arr.length), retryAfterSec: 0 };
}

export function resetMemoryRateLimits(): void {
  memoryBuckets.clear();
}
