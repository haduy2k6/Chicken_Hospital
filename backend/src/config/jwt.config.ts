import { registerAs } from '@nestjs/config';

export const JWT_ISSUER = 'chicken-guy-api';
export const ACCESS_AUDIENCE = 'chicken-guy-web';
export const ACCESS_TOKEN_TYP = 'access';

export default registerAs('jwt', () => ({
  secret: process.env.ACCESS_TOKEN_SECRET,
  signOptions: { expiresIn: '15m' as const },
  issuer: JWT_ISSUER,
  audience: ACCESS_AUDIENCE,
  type: ACCESS_TOKEN_TYP,
}));
