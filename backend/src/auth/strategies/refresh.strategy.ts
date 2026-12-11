import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Strategy } from 'passport-jwt';
import { REFRESH_COOKIE } from '../../common/utils/auth-cookie.util.js';
import refreshJwt from '../../config/refresh-jwt.config.js';
import { JWT_ISSUER, REFRESH_AUDIENCE, REFRESH_TOKEN_TYP } from '../token.constants.js';

const extractRefreshToken = (request: Request): string | null => request?.cookies?.[REFRESH_COOKIE] ?? null;

type RefreshPayload = { sub: string; sid?: string; sat?: number; typ?: string };

@Injectable()
export class RefreshTokenStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(@Inject(refreshJwt.KEY) config: ConfigType<typeof refreshJwt>) {
    super({
      jwtFromRequest: extractRefreshToken,
      secretOrKey: config.secret!,
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: REFRESH_AUDIENCE,
      passReqToCallback: true,
    });
  }

  async validate(request: Request, payload: RefreshPayload) {
    const refreshToken = extractRefreshToken(request);
    if (!refreshToken) throw new UnauthorizedException('Refresh token missing');
    if (!payload.sid || payload.typ !== REFRESH_TOKEN_TYP || !payload.sub) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ');
    }

    return {
      userId: payload.sub,
      sid: payload.sid,
      refreshToken,
      sat: payload.sat,
    };
  }
}
