import { Inject, Injectable, Logger } from '@nestjs/common';
import { Redis } from '@upstash/redis';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { UPSTASH_REDIS } from './redis.provider.js';

export type RefreshCheck = 'current' | 'previous' | 'invalid';

const GRACE_SECONDS = 30;
const LOCK_SECONDS = 10;
const ACTIVE_CACHE_MS = 5_000;
const ACTIVE_CACHE_MAX = 10_000;
// Cache rất ngắn trong tiến trình để các endpoint đọc nhiều (hàng đợi bác sĩ,
// danh sách bác sĩ công khai) không phải gọi Upstash ở mọi request, trong khi
// vẫn giữ thời gian thu hồi gần như tức thời.
const LOCAL_CACHE_MS = 2_000;
const LOCAL_CACHE_MAX = 2_000;

type LocalEntry = { value: unknown; expiresAt: number };

const decode = <T>(raw: unknown): T | null => {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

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
  private readonly localCache = new Map<string, LocalEntry>();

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
    const now = Date.now();
    const local = this.localCache.get(key);
    if (local && local.expiresAt > now) return local.value as T;
    if (local) this.localCache.delete(key);

    const cached = decode<T>(await this.cacheUser.get<unknown>(key));
    if (cached !== null) {
      this.setLocal(key, cached, ttlSeconds, now);
      return cached;
    }

    const value = await loader();
    this.setLocal(key, value, ttlSeconds, now);
    // best-effort cache set; don't fail request on cache write issue
    try {
      await this.cacheUser.set(key, value, { ex: ttlSeconds });
    } catch (err) {
      this.log.warn(`Không ghi được cache ${key}: ${(err as Error).message}`);
    }
    return value;
  }

  async invalidate(key: string): Promise<void> {
    this.localCache.delete(key);
    await this.cacheUser.del(key);
  }

  private setLocal(key: string, value: unknown, ttlSeconds: number, now: number): void {
    if (ttlSeconds <= 0) return;
    const ttlMs = Math.min(ttlSeconds * 1_000, LOCAL_CACHE_MS);
    if (ttlMs <= 0) return;
    this.localCache.set(key, { value, expiresAt: now + ttlMs });

    if (this.localCache.size <= LOCAL_CACHE_MAX) return;
    for (const [k, entry] of this.localCache) {
      if (entry.expiresAt <= now) this.localCache.delete(k);
    }
    if (this.localCache.size > LOCAL_CACHE_MAX) {
      const oldest = this.localCache.keys().next().value;
      if (oldest) this.localCache.delete(oldest);
    }
  }

  async storeRefreshToken(userId: string, sid: string, token: string, ttlSeconds: number): Promise<void> {
    await this.cacheUser
      .pipeline()
      .set(this.currentKey(userId, sid), this.hashToken(token), { ex: ttlSeconds })
      .sadd(this.setKey(userId), sid)
      .expire(this.setKey(userId), ttlSeconds)
      .exec();
    this.markActive(this.currentKey(userId, sid), Date.now());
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
    const [current, prev] = await this.cacheUser
      .pipeline()
      .get<string>(this.currentKey(userId, sid))
      .get<string>(this.prevKey(userId, sid))
      .exec();
    if (this.equalHex(current, hash)) return 'current';
    return this.equalHex(prev, hash) ? 'previous' : 'invalid';
  }

  private markActive(key: string, now: number): void {
    if (this.activeUntil.size >= ACTIVE_CACHE_MAX) {
      for (const [k, until] of this.activeUntil) {
        if (until <= now) this.activeUntil.delete(k);
      }
      if (this.activeUntil.size >= ACTIVE_CACHE_MAX) {
        const oldest = this.activeUntil.keys().next().value;
        if (oldest) this.activeUntil.delete(oldest);
      }
    }
    this.activeUntil.set(key, now + ACTIVE_CACHE_MS);
  }

  async isSessionActive(userId: string, sid: string): Promise<boolean> {
    const key = this.currentKey(userId, sid);
    const now = Date.now();
    const cachedUntil = this.activeUntil.get(key);
    if (cachedUntil && cachedUntil > now) return true;
    if (cachedUntil) this.activeUntil.delete(key);

    const current = await this.cacheUser.get<string>(key);
    if (current === null || current === undefined) return false;

    this.markActive(key, now);
    return true;
  }

  /**
   * Đọc trạng thái session và profile trong MỘT round-trip tới Upstash.
   * Đây là đường nóng của mọi request đã xác thực: trước đây strategy gọi
   * isSessionActive() rồi getUserProfile() (2 round-trip), nay gộp lại còn 1.
   */
  async readAccessContext<T>(
    userId: string,
    sid: string,
  ): Promise<{ active: boolean; profile: T | null }> {
    const now = Date.now();
    const sessionKey = this.currentKey(userId, sid);
    const profileKey = this.profileKey(userId);

    const cachedUntil = this.activeUntil.get(sessionKey);
    const knownActive = !!cachedUntil && cachedUntil > now;
    if (cachedUntil && cachedUntil <= now) this.activeUntil.delete(sessionKey);

    // Profile đã có TTL 300s trong Redis nên cache 2s tại tiến trình không làm
    // tăng đáng kể độ trễ thu hồi, nhưng giúp các trang gọi nhiều API song song
    // không phải tới Upstash cho từng request.
    const localProfile = this.localCache.get(profileKey);
    const knownProfile = localProfile && localProfile.expiresAt > now ? (localProfile.value as T) : null;
    if (knownActive && knownProfile !== null) return { active: true, profile: knownProfile };

    const pipeline = this.cacheUser.pipeline();
    if (!knownActive) pipeline.get<string>(sessionKey);
    if (knownProfile === null) pipeline.get<unknown>(profileKey);

    const results = (await pipeline.exec()) as unknown[];
    let index = 0;
    const active = knownActive || (results[index++] !== null && results[index - 1] !== undefined);
    const profile = knownProfile ?? decode<T>(results[index]);

    if (active) this.markActive(sessionKey, now);
    if (profile !== null) this.setLocal(profileKey, profile, 300, now);
    return { active, profile };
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
    const profileKey = this.profileKey(userId);
    const keys = [profileKey, this.setKey(userId), ...sids.flatMap((s) => [this.currentKey(userId, s), this.prevKey(userId, s)])];
    for (const s of sids) this.activeUntil.delete(this.currentKey(userId, s));
    this.localCache.delete(profileKey);
    if (keys.length) await this.cacheUser.del(...keys);
  }

  async cacheUserProfile(userId: string, profile: unknown, ttlSeconds = 300): Promise<void> {
    this.setLocal(this.profileKey(userId), profile, ttlSeconds, Date.now());
    try {
      await this.cacheUser.set(this.profileKey(userId), profile, { ex: ttlSeconds });
    } catch (err) {
      this.log.warn(`Không cache được hồ sơ người dùng: ${(err as Error).message}`);
    }
  }

  async getCachedUserProfile<T = unknown>(userId: string): Promise<T | null> {
    const key = this.profileKey(userId);
    const now = Date.now();
    const local = this.localCache.get(key);
    if (local && local.expiresAt > now) return local.value as T;
    try {
      const profile = decode<T>(await this.cacheUser.get<unknown>(key));
      if (profile !== null) this.setLocal(key, profile, 300, now);
      return profile;
    } catch (err) {
      this.log.warn(`Không đọc được cache hồ sơ người dùng: ${(err as Error).message}`);
      return null;
    }
  }
}
