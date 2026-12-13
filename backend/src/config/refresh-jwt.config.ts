import { registerAs } from '@nestjs/config';
import { REFRESH_TTL_SECONDS } from '../common/utils/auth-cookie.util.js';
import { JWT_ISSUER } from './jwt.config.js';

export const REFRESH_AUDIENCE = 'chicken-guy-refresh';
export const REFRESH_TOKEN_TYP = 'refresh';

export default registerAs('refreshToken', () => ({
  secret: process.env.REFRESH_TOKEN_SECRET,
  expiresIn: REFRESH_TTL_SECONDS,
  issuer: JWT_ISSUER,
  audience: REFRESH_AUDIENCE,
  type: REFRESH_TOKEN_TYP,
}));
