import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { RedisUser } from '../../redis/redis.service.js';
import jwtConfig from '../../config/jwt.config.js';
import { AuthService } from '../auth.service.js';
import type { AuthUserDto } from '../dto/auth.dto.js';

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
    // Token thiếu sid/typ không được coi là hợp lệ: nếu bỏ qua kiểm tra sid thì
    // token cũ hoặc token bị thu hồi vẫn đi qua được lớp session.
    if (payload.typ !== this.tokenType || !payload.sub || !payload.sid) {
      throw new UnauthorizedException('Token không hợp lệ');
    }

    const { active, profile } = await this.redisCache.readAccessContext<AuthUserDto>(payload.sub, payload.sid);
    if (!active) throw new UnauthorizedException('Phiên đăng nhập đã kết thúc');

    const resolved = profile?.userId === payload.sub ? profile : await this.authService.getUserProfile(payload.sub);
    return {
      userId: payload.sub,
      sid: payload.sid,
      role: resolved.role,
      name: resolved.name,
      email: resolved.email,
      avatar: resolved.avatar,
    };
  }
}
