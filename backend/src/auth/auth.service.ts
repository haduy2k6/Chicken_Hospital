import { randomUUID } from 'node:crypto';
import { HttpException, HttpStatus, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import jwtConfig from '../config/jwt.config.js';
import refreshJwt from '../config/refresh-jwt.config.js';
import { REFRESH_TTL_SECONDS } from '../common/utils/auth-cookie.util.js';
import type { AuthUserDto, TokenResponseDto } from './dto/auth.dto.js';
import { User, UserRole } from '../entities/user.entity.js';
import { RedisUser } from '../redis/redis.service.js';
import type { ProviderIdentity } from './auth.types.js';

const PROFILE_TTL_SECONDS = 300;
const SESSION_MAX_SECONDS = 30 * 24 * 3600;
const PROFILE_FIELDS = { id: true, activeRole: true, name: true, email: true, avatar: true } as const;
const nowSec = () => Math.floor(Date.now() / 1000);

interface VerifiedPayload {
  sub: string;
  sid?: string;
  sat?: number;
  typ?: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly redis: RedisUser,
    private readonly jwt: JwtService,
    @Inject(jwtConfig.KEY) private readonly accessCfg: ConfigType<typeof jwtConfig>,
    @Inject(refreshJwt.KEY) private readonly refreshCfg: ConfigType<typeof refreshJwt>,
  ) {}

  async signInWithProvider(identity: ProviderIdentity): Promise<AuthUserDto> {
    const user = await this.upsertUser(identity);
    const profile: AuthUserDto = { userId: user.id, role: user.activeRole, name: user.name, email: user.email, avatar: user.avatar };
    await this.redis.cacheUserProfile(user.id, profile, PROFILE_TTL_SECONDS);
    return profile;
  }

  async issueTokens(userId: string, role: UserRole): Promise<TokenResponseDto> {
    const sid = randomUUID();
    const sat = nowSec();
    const [accessToken, refreshToken] = await Promise.all([
      this.accessToken(userId, sid),
      this.refreshToken(userId, sid, sat),
    ]);
    await this.redis.storeRefreshToken(userId, sid, refreshToken, REFRESH_TTL_SECONDS);
    return { accessToken, refreshToken, role };
  }

  async getAccessToken(userId: string, sid?: string): Promise<string> {
    if (!sid || !(await this.redis.isSessionActive(userId, sid))) throw new UnauthorizedException('Phiên đăng nhập đã bị thu hồi');
    return this.accessToken(userId, sid);
  }

  async getUserProfile(userId: string): Promise<AuthUserDto> {
    const cached = await this.redis.getCachedUserProfile<AuthUserDto>(userId);
    if (cached?.userId === userId) return cached;

    const user = await this.users.findOne({ where: { id: userId }, select: PROFILE_FIELDS });
    if (!user) throw new UnauthorizedException('Người dùng không tồn tại');

    const profile: AuthUserDto = { userId: user.id, role: user.activeRole, name: user.name, email: user.email, avatar: user.avatar };
    await this.redis.cacheUserProfile(userId, profile, PROFILE_TTL_SECONDS);
    return profile;
  }

  async refresh(oldToken: string): Promise<TokenResponseDto> {
    const { sub: userId, sid, sat } = await this.verifyRefreshOrThrow(oldToken);
    if (sat && nowSec() - sat > SESSION_MAX_SECONDS) {
      await this.redis.revokeSession(userId, sid);
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
    }

    const lockToken = await this.redis.acquireRefreshLock(userId, sid);
    if (!lockToken) {
      await this.sleep(150);
      return this.retryAfterLock(userId, sid, oldToken);
    }

    try {
      const state = await this.redis.getRefreshTokenState(userId, sid, oldToken);
      if (state === 'current') {
        const [accessToken, refreshToken, role] = await Promise.all([
          this.accessToken(userId, sid),
          this.refreshToken(userId, sid, sat ?? nowSec()),
          this.resolveRole(userId),
        ]);
        await this.redis.rotateRefreshToken(userId, sid, refreshToken, REFRESH_TTL_SECONDS);
        return { accessToken, refreshToken, role };
      }
      if (state === 'previous') return this.recoverGraceRefresh(userId, sid, sat);
      await this.redis.revokeSession(userId, sid);
      throw new UnauthorizedException('Phiên đăng nhập không còn hợp lệ');
    } finally {
      await this.redis.releaseRefreshLock(userId, sid, lockToken);
    }
  }

  async logout(userId: string, sid: string): Promise<void> {
    await this.redis.revokeSession(userId, sid);
  }

  async logoutAll(userId: string): Promise<void> {
    await this.redis.revokeAllSessions(userId);
  }

  async resolveRefreshSession(token: string): Promise<{ userId: string; sid: string }> {
    const payload = await this.verifyRefreshOrThrow(token);
    return { userId: payload.sub, sid: payload.sid };
  }

  private accessToken(userId: string, sid: string): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, sid, typ: this.accessCfg.type, jti: randomUUID() },
      {
        secret: this.accessCfg.secret!,
        expiresIn: this.accessCfg.signOptions.expiresIn,
        issuer: this.accessCfg.issuer,
        audience: this.accessCfg.audience,
        algorithm: 'HS256',
      },
    );
  }

  private refreshToken(userId: string, sid: string, sat: number): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, sid, sat, typ: this.refreshCfg.type, jti: randomUUID() },
      {
        secret: this.refreshCfg.secret!,
        expiresIn: this.refreshCfg.expiresIn,
        issuer: this.refreshCfg.issuer,
        audience: this.refreshCfg.audience,
        algorithm: 'HS256',
      },
    );
  }

  private verifyRefresh(token: string): Promise<VerifiedPayload> {
    return this.jwt.verifyAsync<VerifiedPayload>(token, {
      secret: this.refreshCfg.secret!,
      issuer: this.refreshCfg.issuer,
      audience: this.refreshCfg.audience,
      algorithms: ['HS256'],
    });
  }

  private async verifyRefreshOrThrow(token: string): Promise<Required<Pick<VerifiedPayload, 'sub' | 'sid'>> & { sat?: number }> {
    try {
      const payload = await this.verifyRefresh(token);
      if (!payload.sub || !payload.sid) throw new UnauthorizedException('Refresh token thiếu thông tin phiên');
      return { sub: payload.sub, sid: payload.sid, sat: payload.sat };
    } catch (err) {
      if (err instanceof HttpException) throw err;
      throw new UnauthorizedException('Refresh token không hợp lệ hoặc đã hết hạn');
    }
  }

  private async retryAfterLock(userId: string, sid: string, oldToken: string): Promise<TokenResponseDto> {
    const state = await this.redis.getRefreshTokenState(userId, sid, oldToken);
    if (state === 'invalid') {
      await this.redis.revokeSession(userId, sid);
      throw new UnauthorizedException('Phiên đăng nhập không còn hợp lệ');
    }
    throw new HttpException('Đang làm mới phiên, vui lòng thử lại', HttpStatus.TOO_MANY_REQUESTS);
  }

  private async recoverGraceRefresh(userId: string, sid: string, sat?: number): Promise<TokenResponseDto> {
    const [accessToken, refreshToken, role] = await Promise.all([
      this.accessToken(userId, sid),
      this.refreshToken(userId, sid, sat ?? nowSec()),
      this.resolveRole(userId),
    ]);
    await this.redis.storeRefreshToken(userId, sid, refreshToken, REFRESH_TTL_SECONDS);
    return { accessToken, refreshToken, role };
  }

  private async resolveRole(userId: string): Promise<UserRole> {
    const cached = await this.redis.getCachedUserProfile<AuthUserDto>(userId);
    if (cached?.role) return cached.role;
    const user = await this.users.findOne({ where: { id: userId }, select: { activeRole: true } });
    return user?.activeRole ?? UserRole.PATIENT;
  }

  private async upsertUser(identity: ProviderIdentity): Promise<User> {
    const existing = await this.users.findOne({
      where: { provider: identity.provider, providerId: identity.providerId },
      select: { id: true, activeRole: true, name: true, email: true, avatar: true },
    });

    const name = identity.name?.trim() || undefined;
    const email = identity.email?.trim().toLowerCase() || undefined;
    const avatar = identity.avatar?.trim() || undefined;

    if (!existing) {
      return this.users.save(this.users.create({ provider: identity.provider, providerId: identity.providerId, name, email, avatar, activeRole: UserRole.PATIENT }));
    }

    let dirty = false;
    if (name && name !== existing.name) { existing.name = name; dirty = true; }
    if (email && email !== existing.email) { existing.email = email; dirty = true; }
    if (avatar && avatar !== existing.avatar) { existing.avatar = avatar; dirty = true; }
    return dirty ? this.users.save(existing) : existing;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
