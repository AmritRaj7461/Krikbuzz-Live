import { Redis } from 'ioredis';
import { config } from '../config.js';

export type BusHandler = (channel: string, rawPayload: string) => void;

class EventBus {
  private pub: Redis | null = null;
  private sub: Redis | null = null;
  private kv: Redis | null = null;
  private handlers = new Map<string, Set<BusHandler>>();
  private useRedis = false;

  async init(): Promise<void> {
    if (!config.redisUrl) {
      console.log('[bus] REDIS_URL not set — using in-process EventBus');
      return;
    }

    try {
      const commonOpts = {
        maxRetriesPerRequest: 2,
        enableReadyCheck: true,
        retryStrategy: (times: number) => Math.min(times * 250, 2000),
      };
      this.pub = new Redis(config.redisUrl, commonOpts);
      this.sub = new Redis(config.redisUrl, commonOpts);
      this.kv = new Redis(config.redisUrl, commonOpts);

      this.pub.on('error', (err: Error) => console.error('[redis-pub]', err.message));
      this.sub.on('error', (err: Error) => console.error('[redis-sub]', err.message));
      this.kv.on('error', (err: Error) => console.error('[redis-kv]', err.message));

      await Promise.all([this.pub.ping(), this.sub.ping(), this.kv.ping()]);

      this.sub.on('message', (channel: string, message: string) => {
        const set = this.handlers.get(channel);
        if (!set) return;
        for (const fn of set) {
          try {
            fn(channel, message);
          } catch (err) {
            console.error('[bus] handler error:', err);
          }
        }
      });

      this.useRedis = true;
      console.log(`[bus] Redis Pub/Sub connected (${config.instanceId})`);
    } catch (err) {
      console.warn('[bus] Redis unavailable — falling back to in-process bus:', (err as Error).message);
      this.useRedis = false;
    }
  }

  get isRedisEnabled(): boolean {
    return this.useRedis;
  }

  get redisClient(): Redis | null {
    return this.useRedis ? this.kv : null;
  }

  async subscribe(channel: string, handler: BusHandler): Promise<() => void> {
    let set = this.handlers.get(channel);
    const first = !set;
    if (!set) {
      set = new Set();
      this.handlers.set(channel, set);
    }
    set.add(handler);

    if (this.useRedis && this.sub && first) {
      await this.sub.subscribe(channel);
    }

    return async () => {
      const current = this.handlers.get(channel);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.handlers.delete(channel);
        if (this.useRedis && this.sub) {
          try {
            await this.sub.unsubscribe(channel);
          } catch {
            // ignore shutdown unsubscribe errors
          }
        }
      }
    };
  }

  /** Publish pre-serialized JSON to avoid duplicate JSON.stringify calls across fans. */
  async publishRaw(channel: string, rawPayload: string): Promise<void> {
    if (this.useRedis && this.pub) {
      await this.pub.publish(channel, rawPayload);
      return;
    }
    const set = this.handlers.get(channel);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(channel, rawPayload);
      } catch (err) {
        console.error('[bus] local handler error:', err);
      }
    }
  }

  async publish(channel: string, event: unknown): Promise<void> {
    await this.publishRaw(channel, JSON.stringify(event));
  }

  /** Acquire a short-lived leader lease so only 1 instance runs the demo simulator loop. */
  async tryAcquireLeader(lockKey: string, ttlMs = 8000): Promise<boolean> {
    if (!this.useRedis || !this.kv) return true;
    const ok = await this.kv.set(lockKey, config.instanceId, 'PX', ttlMs, 'NX');
    if (ok === 'OK') return true;
    const current = await this.kv.get(lockKey);
    if (current === config.instanceId) {
      await this.kv.pexpire(lockKey, ttlMs);
      return true;
    }
    return false;
  }

  async close(): Promise<void> {
    await Promise.allSettled([
      this.pub?.quit(),
      this.sub?.quit(),
      this.kv?.quit(),
    ]);
  }
}

export const bus = new EventBus();
export const matchChannel = (matchId: string): string => `krikbuzz:match:${matchId}`;
