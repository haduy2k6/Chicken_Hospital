import { Inject, Injectable, Logger } from '@nestjs/common';
import { Redis } from '@upstash/redis';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { UPSTASH_REDIS } from './redis.provider.js';

export type RefreshCheck = 'current' | 'previous' | 'invalid';

const GRACE_SECONDS = 30;
const LOCK_SECONDS = 10;
const ACTIVE_CACHE_MS = 5_000;
const ACTIVE_CACHE_MAX = 10_000;

const ROTATE_LUA = `
local old = redis.call('GET', KEYS[1])
if old then redis.call('SET', KEYS[2], old, 'EX', ARGV[2]) end
redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[3])
redis.call('SADD', KEYS[3], ARGV[4])
redis.call('EXPIRE', KEYS[3], ARGV[3])
return 1`;

const UNLOCK_LUA = `
if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end
return 0`;

@Injectable()
export class RedisUser {
  private readonly log = new Logger(RedisUser.name);
  private readonly activeUntil = new Map<string, number>();

  constructor(@Inject(UPSTASH_REDIS) private readonly cacheUser: Redis) {}

  private hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

  private equalHex(a: unknown, b: string): boolean {
    if (typeof a !== 'string') return false;
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
  }

  private currentKey = (userId: string, sid: string) => `refresh:${userId}:${sid}`;
  private prevKey = (userId: string, sid: string) => `refresh-prev:${userId}:${sid}`;
  private lockKey = (userId: string, sid: string) => `refresh-lock:${userId}:${sid}`;
  private setKey = (userId: string) => `sessions:${userId}`;
  private profileKey = (userId: string) => `user:profile:${userId}`;

  async remember<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
    const cached = await this.cacheUser.get<unknown>(key);
    if (cached !== null && cached !== undefined) {
      return (typeof cached === 'string' ? JSON.parse(cached) : cached) as T;
    }
    const value = await loader();
    // best-effort cache set; don't fail request on cache write issue
    try {
      await this.cacheUser.set(key, value, { ex: ttlSeconds });
    } catch (err) {
      this.log.warn(`Không ghi được cache ${key}: ${(err as Error).message}`);
    }
    return value;
  }

  async invalidate(key: string): Promise<void> {
    await this.cacheUser.del(key);
  }

  async storeRefreshToken(userId: string, sid: string, token: string, ttlSeconds: number): Promise<void> {
    await this.cacheUser
      .pipeline()
      .set(this.currentKey(userId, sid), this.hashToken(token), { ex: ttlSeconds })
      .sadd(this.setKey(userId), sid)
      .expire(this.setKey(userId), ttlSeconds)
      .exec();
  }

  async rotateRefreshToken(userId: string, sid: string, token: string, ttlSeconds: number): Promise<void> {
    await this.cacheUser.eval(
      ROTATE_LUA,
      [this.currentKey(userId, sid), this.prevKey(userId, sid), this.setKey(userId)],
      [this.hashToken(token), GRACE_SECONDS, ttlSeconds, sid],
    );
  }

  async getRefreshTokenState(userId: string, sid: string, token: string): Promise<RefreshCheck> {
    const hash = this.hashToken(token);
    const [current, prev] = await Promise.all([
      this.cacheUser.get<string>(this.currentKey(userId, sid)),
      this.cacheUser.get<string>(this.prevKey(userId, sid)),
    ]);
    if (this.equalHex(current, hash)) return 'current';
    return this.equalHex(prev, hash) ? 'previous' : 'invalid';
  }

  async isSessionActive(userId: string, sid: string): Promise<boolean> {
    const key = this.currentKey(userId, sid);
    const now = Date.now();
    const cachedUntil = this.activeUntil.get(key);
    if (cachedUntil && cachedUntil > now) return true;
    if (cachedUntil) this.activeUntil.delete(key);

    const current = await this.cacheUser.get<string>(key);
    if (current === null || current === undefined) return false;

    if (this.activeUntil.size >= ACTIVE_CACHE_MAX) {
      for (const [k, until] of this.activeUntil) {
        if (until <= now) this.activeUntil.delete(k);
        if (this.activeUntil.size < ACTIVE_CACHE_MAX) break;
      }
      const oldest = this.activeUntil.keys().next().value;
      if (oldest && this.activeUntil.size >= ACTIVE_CACHE_MAX) this.activeUntil.delete(oldest);
    }
    this.activeUntil.set(key, now + ACTIVE_CACHE_MS);
    return true;
  }

  async acquireRefreshLock(userId: string, sid: string): Promise<string | null> {
    const token = randomUUID();
    const res = await this.cacheUser.set(this.lockKey(userId, sid), token, { nx: true, ex: LOCK_SECONDS });
    return res === 'OK' ? token : null;
  }

  async releaseRefreshLock(userId: string, sid: string, token: string): Promise<void> {
    try {
      await this.cacheUser.eval(UNLOCK_LUA, [this.lockKey(userId, sid)], [token]);
    } catch (err) {
      this.log.warn(`Không nhả được lock refresh ${userId}:${sid}: ${(err as Error).message}`);
    }
  }

  async revokeSession(userId: string, sid: string): Promise<void> {
    this.activeUntil.delete(this.currentKey(userId, sid));
    await this.cacheUser
      .pipeline()
      .del(this.currentKey(userId, sid))
      .del(this.prevKey(userId, sid))
      .srem(this.setKey(userId), sid)
      .exec();
  }

  async revokeAllSessions(userId: string): Promise<void> {
    const sids = (await this.cacheUser.smembers(this.setKey(userId))) as string[];
    const keys = [this.profileKey(userId), this.setKey(userId), ...sids.flatMap((s) => [this.currentKey(userId, s), this.prevKey(userId, s)])];
    for (const s of sids) this.activeUntil.delete(this.currentKey(userId, s));
    if (keys.length) await this.cacheUser.del(...keys);
  }

  async cacheUserProfile(userId: string, profile: unknown, ttlSeconds = 300): Promise<void> {
    try {
      await this.cacheUser.set(this.profileKey(userId), profile, { ex: ttlSeconds });
    } catch (err) {
      this.log.warn(`Không cache được hồ sơ người dùng: ${(err as Error).message}`);
    }
  }

  async getCachedUserProfile<T = unknown>(userId: string): Promise<T | null> {
    try {
      const data = await this.cacheUser.get<unknown>(this.profileKey(userId));
      if (!data) return null;
      return (typeof data === 'string' ? JSON.parse(data) : data) as T;
    } catch (err) {
      this.log.warn(`Không đọc được cache hồ sơ người dùng: ${(err as Error).message}`);
      return null;
    }
  }
}
