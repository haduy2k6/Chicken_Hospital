import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/roles.decorator.js';

@Injectable()
export class AccessGuard extends AuthGuard('jwt') {
  private readonly publicRoutes = new WeakMap<Function, boolean>();

  constructor(private readonly reflector: Reflector) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    // Chạy như guard toàn cục: endpoint công khai không cần Bearer token.
    const handler = context.getHandler();
    let isPublic = this.publicRoutes.get(handler);
    if (isPublic === undefined) {
      isPublic = !!this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [handler, context.getClass()]);
      this.publicRoutes.set(handler, isPublic);
    }
    if (isPublic) return true;
    return super.canActivate(context);
  }
}
