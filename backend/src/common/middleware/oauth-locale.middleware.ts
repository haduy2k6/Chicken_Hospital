import type { NextFunction, Request, Response } from 'express';
import type { OAuthRequest } from '../../auth/auth.types.js';
import { STATE_COOKIE, unpackState } from '../utils/auth-cookie.util.js';
import { toLocale } from '../utils/safe-redirect.util.js';

const GOOGLE_CALLBACK_PATH = '/auth/google/callback';
const isGoogleCallbackPath = (path: string): boolean => path.replace(/\/+$/, '') === GOOGLE_CALLBACK_PATH;

const localeFromReferer = (referer?: string): string | undefined => {
  try {
    return referer ? new URL(referer).pathname.split('/')[1] : undefined;
  } catch {
    return undefined;
  }
};

export function oauthLocale(request: Request, _response: Response, next: NextFunction): void {
  const req = request as OAuthRequest;
  const path = req.originalUrl.split('?')[0];

  req.oauthLocale = isGoogleCallbackPath(path)
    ? unpackState(req.cookies?.[STATE_COOKIE]).locale
    : toLocale(req.query?.locale ?? localeFromReferer(req.headers.referer));
  next();
}
