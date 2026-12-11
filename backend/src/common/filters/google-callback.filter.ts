import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { STATE_COOKIE, clearAuthCookies, clearOptions, stateCookieOptions } from '../utils/auth-cookie.util.js';
import { DEFAULT_LOCALE, frontUrl } from '../utils/safe-redirect.util.js';
import type { Locale } from '../utils/safe-redirect.util.js';

@Catch()
export class GoogleCallbackFilter implements ExceptionFilter {
  private readonly logger = new Logger(GoogleCallbackFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request & { oauthLocale?: Locale }>();
    const res = http.getResponse<Response>();

    this.log(exception);
    if (res.headersSent) return;

    clearAuthCookies(res);
    res.clearCookie(STATE_COOKIE, clearOptions(stateCookieOptions()));

    const locale = req.oauthLocale ?? DEFAULT_LOCALE;
    res.redirect(`${frontUrl(locale)}?auth=error&reason=${encodeURIComponent(this.reasonOf(exception))}`);
  }

  private reasonOf(exception: unknown): string {
    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      if (typeof body === 'object' && body !== null && 'code' in body) return String(body.code);
      return 'unauthorized';
    }
    return 'server_error';
  }

  private log(exception: unknown) {
    if (exception instanceof HttpException) {
      // Do not log request/query data to avoid leaking OAuth params/tokens.
      this.logger.warn(`Google OAuth callback failed: status=${exception.getStatus()}`);
    } else if (exception instanceof Error) {
      this.logger.error(`Google OAuth callback failed: ${exception.name}`);
    } else {
      this.logger.error('Google OAuth callback failed: unknown error');
    }
  }
}
