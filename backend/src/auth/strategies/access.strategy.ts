import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { RedisUser } from '../../redis/redis.service.js';
import jwtConfig from '../../config/jwt.config.js';
import { AuthService } from '../auth.service.js';

type AccessPayload = { sub: string; sid?: string; typ?: string };

@Injectable()
export class AccessTokenStrategy extends PassportStrategy(Strategy, 'jwt') {
  private readonly tokenType: string;

  constructor(
    @Inject(jwtConfig.KEY) config: ConfigType<typeof jwtConfig>,
    private readonly authService: AuthService,
    private readonly redisCache: RedisUser,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.secret!,
      algorithms: ['HS256'],
      issuer: config.issuer,
      audience: config.audience,
    });
    this.tokenType = config.type;
  }

  async validate(payload: AccessPayload) {
    if (payload.typ !== this.tokenType || !payload.sub) {
      throw new UnauthorizedException('Token không hợp lệ');
    }
    if (payload.sid && !(await this.redisCache.isSessionActive(payload.sub, payload.sid))) {
      throw new UnauthorizedException('Phiên đăng nhập đã kết thúc');
    }

    const profile = await this.authService.getUserProfile(payload.sub);
    return { userId: payload.sub, role: profile.role, sid: payload.sid };
  }
}
