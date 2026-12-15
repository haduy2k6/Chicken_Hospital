import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { frontOrigin, isFrontOrigin } from './common/utils/safe-redirect.util.js';

async function bootstrap() {
  frontOrigin();

  const app = await NestFactory.create(AppModule);
  const httpInstance = app.getHttpAdapter().getInstance();
  httpInstance.set('trust proxy', 1);
  httpInstance.disable('x-powered-by');
  // Query mặc định của Express dùng qs (nested object) vừa tốn CPU vừa có bề mặt
  // prototype-pollution; API này chỉ cần query đơn giản.
  httpInstance.set('query parser', 'simple');
  // ETag không có ý nghĩa với API trả dữ liệu riêng tư và làm tốn CPU băm body.
  httpInstance.set('etag', false);

  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    hsts: process.env.NODE_ENV === 'production'
      ? { maxAge: 15_552_000, includeSubDomains: true, preload: false }
      : false,
  }));
  app.use(cookieParser());
  app.enableCors({
    origin: (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) => cb(null, isFrontOrigin(origin)),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-AI-Key'],
    maxAge: 600,
  });
  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 4002);
  if (!Number.isInteger(port) || port <= 0 || port > 65_535) throw new Error('PORT không hợp lệ');
  await app.listen(port);
}
await bootstrap();
