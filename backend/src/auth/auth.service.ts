import { randomUUID } from 'node:crypto';
import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { REFRESH_TTL_SECONDS } from '../common/utils/auth-cookie.util.js';
import type { AuthUserDto, TokenResponseDto } from './dto/auth.dto.js';
import { User, UserRole } from '../entities/user.entity.js';
import { RedisUser } from '../redis/redis.service.js';
import type { ProviderIdentity } from './auth.types.js';
import { TokenService, type VerifiedPayload } from './token.service.js';

const PROFILE_TTL_SECONDS = 300;
const SESSION_MAX_SECONDS = 30 * 24 * 3600;
const PROFILE_FIELDS = { id: true, activeRole: true, name: true, email: true, avatar: true } as const;
const nowSec = () => Math.floor(Date.now() / 1000);

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly redis: RedisUser,
    private readonly tokens: TokenService,
  ) {}

  async signInWithProvider(identity: ProviderIdentity): Promise<AuthUserDto> {
    const user = await this.upsertUser(identity);
    const profile: AuthUserDto = { userId: user.id, role: user.activeRole, name: user.name, email: user.email, avatar: user.avatar };
    await this.redis.cacheUserProfile(user.id, profile, PROFILE_TTL_SECONDS);
    return profile;
  }

  private findByProvider(identity: ProviderIdentity) {
    return this.users.findOne({ where: { provider: identity.provider, providerId: identity.providerId }, select: PROFILE_FIELDS });
  }

  private async upsertUser(identity: ProviderIdentity): Promise<User> {
    const existing = await this.findByProvider(identity);
    const user = existing ?? this.users.create({ provider: identity.provider, providerId: identity.providerId, activeRole: UserRole.PATIENT });
    let changed = !existing;
    if (identity.name && user.name !== identity.name) { user.name = identity.name; changed = true; }
    if (identity.email && user.email !== identity.email) { user.email = identity.email; changed = true; }
    if (identity.avatar && user.avatar !== identity.avatar) { user.avatar = identity.avatar; changed = true; }
    if (!changed) return user;
    try {
      return await this.users.save(user);
    } catch (error) {
      if (existing) throw error;
      const raced = await this.findByProvider(identity);
      if (raced) return raced;
      throw error;
    }
  }

  async startSession(userId: string): Promise<string> {
    const sid = randomUUID();
    const refreshToken = await this.tokens.refreshToken(userId, sid, nowSec());
    await this.redis.saveRefresh(refreshToken, userId, sid, REFRESH_TTL_SECONDS);
    return refreshToken;
  }

  async refreshTokens(userId: string, sid: string, incomingRefreshToken: string, sat?: number): Promise<TokenResponseDto> {
    const startedAt = sat ?? nowSec();
    if (nowSec() - startedAt > SESSION_MAX_SECONDS) {
      await this.redis.revokeSession(userId, sid);
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
    }
    if (!(await this.redis.acquireRefreshLock(userId, sid))) {
      throw new HttpException('Phiên đang được làm mới, vui lòng thử lại', HttpStatus.TOO_MANY_REQUESTS);
    }

    try {
      const state = await this.redis.checkRefresh(incomingRefreshToken, userId, sid);
      if (state === 'invalid') {
        await this.redis.revokeSession(userId, sid);
        throw new UnauthorizedException('Phiên làm việc không hợp lệ hoặc đã hết hạn');
      }
      const profile = await this.getProfile(userId, true).catch(async (err) => {
        await this.redis.revokeSession(userId, sid);
        throw err;
      });
      const [accessToken, refreshToken] = await Promise.all([
        this.tokens.accessToken(userId, sid),
        this.tokens.refreshToken(userId, sid, startedAt),
      ]);
      await this.redis.saveRefresh(refreshToken, userId, sid, REFRESH_TTL_SECONDS);
      return { accessToken, refreshToken, role: profile.role, name: profile.name, email: profile.email, avatar: profile.avatar };
    } finally {
      await this.redis.releaseRefreshLock(userId, sid);
    }
  }

  async logoutSession(userId: string, sid: string): Promise<void> {
    await this.redis.revokeSession(userId, sid);
  }

  async logoutAll(userId: string): Promise<void> {
    await this.redis.revokeAllSessions(userId);
  }

  async getProfile(userId: string, fresh = false): Promise<AuthUserDto> {
    if (!fresh) {
      const cached = await this.redis.getCachedUserProfile<AuthUserDto>(userId);
      if (cached) return cached;
    }
    const user = await this.users.findOne({ where: { id: userId }, select: PROFILE_FIELDS });
    if (!user) throw new UnauthorizedException('Người dùng không tồn tại hoặc đã bị thu hồi quyền');
    const profile: AuthUserDto = { userId: user.id, role: user.activeRole, name: user.name, email: user.email, avatar: user.avatar };
    void this.redis.cacheUserProfile(userId, profile, PROFILE_TTL_SECONDS);
    return profile;
  }

  verifyRefreshToken(token: string): Promise<VerifiedPayload | null> {
    return this.tokens.verifyRefresh(token);
  }

  verifyAccessTokenIgnoringExpiry(token: string): Promise<VerifiedPayload | null> {
    return this.tokens.verifyAccessIgnoringExpiry(token);
  }

  async resolveLogoutPayload(refreshToken?: string | null, accessToken?: string | null): Promise<VerifiedPayload | null> {
    return (refreshToken ? await this.verifyRefreshToken(refreshToken) : null)
      ?? (accessToken ? await this.verifyAccessTokenIgnoringExpiry(accessToken) : null);
  }
}
