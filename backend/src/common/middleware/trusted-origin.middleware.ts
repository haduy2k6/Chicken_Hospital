import { ForbiddenException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { frontOrigin } from '../utils/safe-redirect.util.js';

export function trustedOrigin(request: Request, _response: Response, next: NextFunction): void {
  if (request.headers.origin !== frontOrigin()) {
    throw new ForbiddenException('Origin không được phép');
  }
  next();
}
