import { createHash, timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

@Injectable()
export class AiCallbackGuard implements CanActivate {
  private readonly secretDigest: Buffer | undefined;

  constructor(config: ConfigService) {
    const secret = config.get<string>('AI_CALLBACK_SECRET');
    // So sánh digest cố định 32 byte để không lộ độ dài bí mật qua timing.
    this.secretDigest = secret && secret.length > 0 ? digest(secret) : undefined;
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.headers['x-ai-key'];
    if (!this.secretDigest || typeof provided !== 'string' || provided.length === 0) {
      throw new UnauthorizedException();
    }
    if (!timingSafeEqual(digest(provided), this.secretDigest)) throw new UnauthorizedException();
    return true;
  }
}
