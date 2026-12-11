import { Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException, UseFilters, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { GoogleCallbackFilter } from '../common/filters/google-callback.filter.js';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../common/utils/auth-cookie.util.js';
import { bearerTokenFrom } from '../common/utils/request.util.js';
import { frontUrl } from '../common/utils/safe-redirect.util.js';
import { AuditService } from '../case-support/audit.service.js';
import { AiAnalysisService } from '../case-support/ai-analysis.service.js';
import { AuthService } from './auth.service.js';
import type { OAuthRequest } from './auth.types.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { toSiteRole } from './dto/auth.dto.js';
import type { AuthUserDto } from './dto/auth.dto.js';
import { AccessGuard } from './guards/access-token.guard.js';
import { GoogleGuard } from './guards/google.guard.js';
import { RefreshGuard } from './guards/refresh-token.guard.js';

type GoogleCallbackRequest = OAuthRequest & { user: AuthUserDto };
type RefreshUser = { userId: string; sid: string; refreshToken: string; sat?: number };

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly aiAnalysisService: AiAnalysisService,
    private readonly audit: AuditService,
  ) {}

  @Get('google')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @UseGuards(GoogleGuard)
  googleLogin(): void {}

  @Get('google/callback')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseGuards(GoogleGuard)
  @UseFilters(GoogleCallbackFilter)
  async googleCallback(@Req() req: GoogleCallbackRequest, @Res() res: Response) {
    const siteRole = toSiteRole(req.user.role);
    const refreshToken = await this.authService.startSession(req.user.userId);
    setAuthCookies(res, refreshToken, siteRole);
    void this.audit.log({ actorUserId: req.user.userId, action: 'auth.login_success', entityType: 'user', entityId: req.user.userId });
    void this.aiAnalysisService.checkHealth();
    return res.redirect(`${frontUrl(req.oauthLocale, siteRole)}?auth=success`);
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseGuards(RefreshGuard)
  async refresh(@Req() req: Request & { user: RefreshUser }, @Res({ passthrough: true }) res: Response) {
    const { userId, sid, refreshToken, sat } = req.user;
    try {
      const result = await this.authService.refreshTokens(userId, sid, refreshToken, sat);
      const siteRole = toSiteRole(result.role);
      if (result.refreshToken) setAuthCookies(res, result.refreshToken, siteRole);
      void this.audit.log({ actorUserId: userId, action: 'auth.refresh_success', entityType: 'session', entityId: sid });
      return { accessToken: result.accessToken, userId, role: siteRole, name: result.name, email: result.email, avatar: result.avatar };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        clearAuthCookies(res);
        void this.audit.log({ actorUserId: userId, action: 'auth.refresh_failed', entityType: 'session', entityId: sid });
      }
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const payload = await this.authService.resolveLogoutPayload(req.cookies?.[REFRESH_COOKIE], bearerTokenFrom(req));
    if (payload?.sub && payload.sid) {
      await this.authService.logoutSession(payload.sub, payload.sid).catch(() => undefined);
      void this.audit.log({ actorUserId: payload.sub, action: 'auth.logout', entityType: 'session', entityId: payload.sid });
    }
    clearAuthCookies(res);
    return { success: true, message: 'Đã đăng xuất thành công' };
  }

  @Post('logout-all')
  @UseGuards(AccessGuard)
  @HttpCode(200)
  async logoutAll(@CurrentUser('userId') userId: string, @Res({ passthrough: true }) res: Response) {
    await this.authService.logoutAll(userId);
    clearAuthCookies(res);
    void this.audit.log({ actorUserId: userId, action: 'auth.logout_all', entityType: 'user', entityId: userId });
    return { success: true, message: 'Đã đăng xuất khỏi mọi thiết bị' };
  }

  @Get('me')
  @UseGuards(AccessGuard)
  getProfile(@CurrentUser() user: AuthUserDto) {
    return { userId: user.userId, role: toSiteRole(user.role), name: user.name, email: user.email, avatar: user.avatar };
  }
}
