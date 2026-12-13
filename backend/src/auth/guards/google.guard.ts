import { randomBytes, timingSafeEqual } from 'node:crypto';
import { ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';
import {
  STATE_COOKIE,
  clearOptions,
  packState,
  stateCookieOptions,
  unpackState,
} from '../../common/utils/auth-cookie.util.js';
import type { OAuthRequest } from '../auth.types.js';

const GOOGLE_CALLBACK_PATH = '/auth/google/callback';
const isGoogleCallbackPath = (path: string): boolean => path.replace(/\/+$/, '') === GOOGLE_CALLBACK_PATH;

const safeEqual = (a: unknown, b: unknown): boolean => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

@Injectable()
export class GoogleGuard extends AuthGuard('google') {
  override canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const request = http.getRequest<OAuthRequest>();

    if (isGoogleCallbackPath(request.path)) {
      this.checkState(request, http.getResponse<Response>());
    }
    return super.canActivate(context);
  }

  override getAuthenticateOptions(context: ExecutionContext) {
    const http = context.switchToHttp();
    const request = http.getRequest<OAuthRequest>();
    if (isGoogleCallbackPath(request.path)) return {};

    const nonce = randomBytes(24).toString('base64url');
    http.getResponse<Response>().cookie(STATE_COOKIE, packState(nonce, request.oauthLocale), stateCookieOptions());
    return { state: nonce, prompt: 'select_account' };
  }

  private checkState(request: OAuthRequest, response: Response): void {
    const { nonce } = unpackState(request.cookies?.[STATE_COOKIE]);
    response.clearCookie(STATE_COOKIE, clearOptions(stateCookieOptions()));

    const state = request.query?.state;
    if (typeof state !== 'string' || !nonce || !safeEqual(state, nonce)) {
      throw new ForbiddenException({
        code: 'invalid_state',
        message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn, vui lòng thử lại',
      });
    }
  }
}
