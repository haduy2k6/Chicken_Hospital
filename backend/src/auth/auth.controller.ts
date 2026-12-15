import { Controller, Get, HttpCode, Post, Req, Res, UseFilters, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { GoogleCallbackFilter } from '../common/filters/google-callback.filter.js';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../common/utils/auth-cookie.util.js';
import { frontUrl } from '../common/utils/safe-redirect.util.js';
import { AuditService } from '../case-support/audit.service.js';
import { AuthService } from './auth.service.js';
import type { OAuthRequest } from './auth.types.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Authenticated, Public } from './decorators/roles.decorator.js';
import { toSiteRole } from './dto/auth.dto.js';
import type { AuthUserDto } from './dto/auth.dto.js';
import { GoogleGuard } from './guards/google.guard.js';
import { RefreshGuard } from './guards/refresh-token.guard.js';

type GoogleCallbackRequest = OAuthRequest & { user: AuthUserDto };
type RefreshUser = { userId: string; sid: string; refreshToken: string };
type AccessUser = { userId: string; sid?: string; role: AuthUserDto['role'] };

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly audit: AuditService,
  ) {}

  @Get('google')
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(GoogleGuard)
  googleLogin(): void {}

  @Get('google/callback')
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(GoogleGuard)
  @UseFilters(GoogleCallbackFilter)
  async googleCallback(@Req() req: GoogleCallbackRequest, @Res() res: Response): Promise<void> {
    const tokens = await this.authService.issueTokens(req.user.userId, req.user.role);
    setAuthCookies(res, tokens.refreshToken!, toSiteRole(tokens.role ?? req.user.role));
    void this.audit.log({
      actorUserId: req.user.userId,
      action: 'auth.login',
      entityType: 'user',
      entityId: req.user.userId,
      metadata: { provider: 'google' },
    });
    res.redirect(frontUrl(req.oauthLocale, toSiteRole(req.user.role)));
  }

  @Post('refresh-token')
  @Authenticated()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async refreshAccess(@CurrentUser() user: AccessUser) {
    return { accessToken: await this.authService.getAccessToken(user.userId, user.sid) };
  }

  @Post('refresh')
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseGuards(RefreshGuard)
  async refresh(@CurrentUser() user: RefreshUser, @Res({ passthrough: true }) res: Response) {
    const [tokens, profile] = await Promise.all([
      this.authService.refresh(user.refreshToken),
      this.authService.getUserProfile(user.userId),
    ]);
    setAuthCookies(res, tokens.refreshToken!, toSiteRole(profile.role));
    void this.audit.log({ actorUserId: user.userId, action: 'auth.refresh', entityType: 'session', entityId: user.sid });
    return { ...profile, accessToken: tokens.accessToken };
  }

  @Post('logout')
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const refreshToken = request.cookies?.[REFRESH_COOKIE];
    if (refreshToken) {
      try {
        const user = await this.authService.resolveRefreshSession(refreshToken);
        await this.authService.logout(user.userId, user.sid);
        void this.audit.log({ actorUserId: user.userId, action: 'auth.logout', entityType: 'session', entityId: user.sid });
      } catch {
      }
    }
    clearAuthCookies(res);
  }

  @Post('logout-all')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(RefreshGuard)
  @HttpCode(204)
  async logoutAll(@CurrentUser() user: RefreshUser, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.authService.logoutAll(user.userId);
    void this.audit.log({ actorUserId: user.userId, action: 'auth.logout_all', entityType: 'user', entityId: user.userId });
    clearAuthCookies(res);
  }

  @Get('profile')
  @Authenticated()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async getProfile(@CurrentUser() user: AccessUser) {
    return this.authService.getUserProfile(user.userId);
  }
}
