import type { NextFunction, Request, Response } from 'express';
import type { OAuthRequest } from '../../auth/auth.types.js';
import { STATE_COOKIE, unpackState } from '../utils/auth-cookie.util.js';
import { frontOrigin, toLocale } from '../utils/safe-redirect.util.js';

const GOOGLE_CALLBACK_PATH = '/auth/google/callback';

// Không cấp phát mảng mới cho mỗi request; chỉ cắt tối đa vài dấu '/' ở cuối.
function isGoogleCallbackPath(path: string): boolean {
  let end = path.length;
  while (end > 0 && path.charCodeAt(end - 1) === 47 /* '/' */) end--;
  return end === GOOGLE_CALLBACK_PATH.length && path.startsWith(GOOGLE_CALLBACK_PATH);
}

const localeFromReferer = (referer?: string): string | undefined => {
  if (!referer) return undefined;
  try {
    const url = new URL(referer);
    // Chỉ tin referer đến từ chính frontend; referer ngoài chỉ có thể ảnh hưởng
    // tới locale nhưng vẫn nên đóng lại để không phụ thuộc dữ liệu bên ngoài.
    if (url.origin !== frontOrigin()) return undefined;
    return url.pathname.split('/')[1];
  } catch {
    return undefined;
  }
};

export function oauthLocale(request: Request, _response: Response, next: NextFunction): void {
  const req = request as OAuthRequest;
  // originalUrl mới là đường dẫn đầy đủ (req.path có thể đã bị cắt prefix khi
  // middleware được mount theo route). Chỉ cắt query, không split tạo mảng.
  const url = req.originalUrl;
  const queryStart = url.indexOf('?');
  const path = queryStart === -1 ? url : url.slice(0, queryStart);

  req.oauthLocale = isGoogleCallbackPath(path)
    ? unpackState(req.cookies?.[STATE_COOKIE]).locale
    : toLocale(req.query?.locale ?? localeFromReferer(req.headers.referer));
  next();
}
