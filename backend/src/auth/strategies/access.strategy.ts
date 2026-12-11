import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { RedisUser } from '../../redis/redis.service.js';
import jwtConfig from '../../config/jwt.config.js';
import { AuthService } from '../auth.service.js';
import { ACCESS_AUDIENCE, ACCESS_TOKEN_TYP, JWT_ISSUER } from '../token.constants.js';

type AccessPayload = { sub: string; sid?: string; typ?: string };

@Injectable()
export class AccessTokenStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    @Inject(jwtConfig.KEY) config: ConfigType<typeof jwtConfig>,
    private readonly authService: AuthService,
    private readonly redisCache: RedisUser,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.secret!,
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: ACCESS_AUDIENCE,
    });
  }

  async validate(payload: AccessPayload) {
    if (payload.typ !== ACCESS_TOKEN_TYP || !payload.sub) {
      throw new UnauthorizedException('Token không hợp lệ');
    }
    if (payload.sid && !(await this.redisCache.isSessionActive(payload.sub, payload.sid))) {
      throw new UnauthorizedException('Phiên đăng nhập đã kết thúc');
    }

    const profile = await this.authService.getProfile(payload.sub);
    return { userId: payload.sub, role: profile.role, sid: payload.sid };
  }
}
