import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth.types.js';
import { AUTHENTICATED_ONLY_KEY, IS_PUBLIC_KEY, Roles } from '../decorators/roles.decorator.js';
import type { UserRole } from '../dto/auth.dto.js';

interface RoutePolicy {
  isPublic: boolean;
  anyAuthenticated: boolean;
  roles: readonly UserRole[] | null;
}

@Injectable()
export class RolesGuard implements CanActivate {
  // Metadata decorator là bất biến theo route: tính một lần rồi tái sử dụng.
  private readonly policies = new WeakMap<Function, RoutePolicy>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const policy = this.policyOf(context);
    if (policy.isPublic) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user?.userId) throw new UnauthorizedException('Chưa đăng nhập');

    // Endpoint chỉ yêu cầu đăng nhập (profile, refresh access token...).
    if (policy.anyAuthenticated) return true;

    // Fail-closed: route không khai báo @Public/@Authenticated/@Roles sẽ bị chặn,
    // tránh trường hợp thêm controller mới mà quên gắn guard như trước.
    if (!policy.roles?.length) throw new ForbiddenException('Tài nguyên chưa được khai báo quyền truy cập');

    if (!user.role) throw new ForbiddenException('Không xác định được quyền người dùng');
    if (!policy.roles.includes(user.role)) {
      throw new ForbiddenException(`Quyền ${user.role} không được phép truy cập tài nguyên này.`);
    }
    return true;
  }

  private policyOf(context: ExecutionContext): RoutePolicy {
    const handler = context.getHandler();
    const cached = this.policies.get(handler);
    if (cached) return cached;

    const targets = [handler, context.getClass()];
    const policy: RoutePolicy = {
      isPublic: !!this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets),
      anyAuthenticated: !!this.reflector.getAllAndOverride<boolean>(AUTHENTICATED_ONLY_KEY, targets),
      roles: this.reflector.getAllAndOverride<UserRole[]>(Roles, targets) ?? null,
    };
    this.policies.set(handler, policy);
    return policy;
  }
}
