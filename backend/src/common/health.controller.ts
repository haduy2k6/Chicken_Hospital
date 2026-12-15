import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/roles.decorator.js';

@Controller('health')
@Public()
@SkipThrottle()
export class HealthController {
  @Get()
  check(): { status: 'ok'; uptimeSec: number } {
    return { status: 'ok', uptimeSec: Math.floor(process.uptime()) };
  }
}
