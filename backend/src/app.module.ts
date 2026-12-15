import {
  CallHandler, ExecutionContext, Injectable, MiddlewareConsumer, Module, NestInterceptor, NestModule,
  RequestMethod, ValidationPipe,
} from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Response } from 'express';
import type { Observable } from 'rxjs';
import { AuthModule } from './auth/auth.module.js';
import { AccessGuard } from './auth/guards/access-token.guard.js';
import { RolesGuard } from './auth/guards/roles.guard.js';
import { CaseSupportModule } from './case-support/case-support.module.js';
import { validateEnv } from './config/env.validation.js';
import databaseConfig from './config/database.config.js';
import { DoctorModule } from './doctor/doctor.module.js';
import { PatientModule } from './patient/patient.module.js';
import { RedisModule } from './redis/redis.module.js';
import { SchedulingModule } from './scheduling/scheduling.module.js';
import { trustedOrigin } from './common/middleware/trusted-origin.middleware.js';
import { HealthController } from './common/health.controller.js';

/**
 * Mặc định không cho trình duyệt/proxy cache response API (dữ liệu bệnh án).
 * Endpoint công khai chủ động đặt Cache-Control qua @Header nên vẫn ghi đè được.
 * Interceptor chỉ đọc/ghi header, không tạo thêm promise nên gần như không tốn CPU.
 */
@Injectable()
class PrivateResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse<Response>();
    if (!response.getHeader('Cache-Control')) response.setHeader('Cache-Control', 'no-store');
    return next.handle();
  }
}

@Module({
  controllers: [HealthController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [databaseConfig], validate: validateEnv }),
    TypeOrmModule.forRootAsync({
      inject: [databaseConfig.KEY],
      useFactory: (db: ConfigType<typeof databaseConfig>) => db,
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120, blockDuration: 60_000 }]),
    RedisModule,
    CaseSupportModule,
    SchedulingModule,
    AuthModule,
    PatientModule,
    DoctorModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: PrivateResponseInterceptor },
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true, transform: true }) },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(trustedOrigin).forRoutes(
      { path: 'auth/refresh', method: RequestMethod.POST },
      { path: 'auth/logout', method: RequestMethod.POST },
      { path: 'auth/logout-all', method: RequestMethod.POST },
    );
  }
}
