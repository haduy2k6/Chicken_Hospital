import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import jwtConfig from '../config/jwt.config.js';
import refreshJwt from '../config/refresh-jwt.config.js';
import { ACCESS_AUDIENCE, ACCESS_TOKEN_TYP, JWT_ISSUER, REFRESH_AUDIENCE, REFRESH_TOKEN_TYP } from './token.constants.js';

export interface VerifiedPayload {
  sub: string;
  sid?: string;
  sat?: number;
  typ?: string;
}

@Injectable()
export class TokenService {
  constructor(
    @Inject(jwtConfig.KEY) private readonly accessCfg: ConfigType<typeof jwtConfig>,
    @Inject(refreshJwt.KEY) private readonly refreshCfg: ConfigType<typeof refreshJwt>,
    private readonly jwt: JwtService,
  ) {}

  accessToken(userId: string, sid: string): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, sid, typ: ACCESS_TOKEN_TYP, jti: randomUUID() },
      { secret: this.accessCfg.secret!, expiresIn: this.accessCfg.signOptions.expiresIn, issuer: JWT_ISSUER, audience: ACCESS_AUDIENCE, algorithm: 'HS256' },
    );
  }

  refreshToken(userId: string, sid: string, sat: number): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, sid, sat, typ: REFRESH_TOKEN_TYP, jti: randomUUID() },
      { secret: this.refreshCfg.secret!, expiresIn: this.refreshCfg.expiresIn, issuer: JWT_ISSUER, audience: REFRESH_AUDIENCE, algorithm: 'HS256' },
    );
  }

  async verifyRefresh(token: string): Promise<VerifiedPayload | null> {
    return this.verify(token, this.refreshCfg.secret!, REFRESH_AUDIENCE, REFRESH_TOKEN_TYP);
  }

  async verifyAccessIgnoringExpiry(token: string): Promise<VerifiedPayload | null> {
    return this.verify(token, this.accessCfg.secret!, ACCESS_AUDIENCE, ACCESS_TOKEN_TYP, true);
  }

  private async verify(token: string, secret: string, audience: string, typ: string, ignoreExpiration = false): Promise<VerifiedPayload | null> {
    try {
      const payload = await this.jwt.verifyAsync<VerifiedPayload>(token, { secret, algorithms: ['HS256'], issuer: JWT_ISSUER, audience, ignoreExpiration });
      return payload.typ === typ && payload.sub ? payload : null;
    } catch {
      return null;
    }
  }
}
