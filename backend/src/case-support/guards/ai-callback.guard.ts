import { timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

const safeEqual = (a: unknown, b: unknown): boolean => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

@Injectable()
export class AiCallbackGuard implements CanActivate {
  private readonly secret: string | undefined;

  constructor(config: ConfigService) {
    this.secret = config.get<string>('AI_CALLBACK_SECRET');
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.headers['x-ai-key'];
    if (!this.secret || !safeEqual(provided, this.secret)) throw new UnauthorizedException();
    return true;
  }
}
