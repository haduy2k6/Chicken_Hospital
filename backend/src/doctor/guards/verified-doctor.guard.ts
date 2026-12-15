import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Repository } from 'typeorm';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { DoctorProfile } from '../../entities/doctor.entity.js';
import { UserRole } from '../../entities/user-role.enum.js';
import { RedisUser } from '../../redis/redis.service.js';
import { DOCTOR_CACHE, type DoctorCtx } from '../doctor.types.js';

type DoctorRequest = Request & { user?: AuthenticatedUser & { doctor?: DoctorCtx } };

@Injectable()
export class VerifiedDoctorGuard implements CanActivate {
  constructor(
    @InjectRepository(DoctorProfile) private readonly doctors: Repository<DoctorProfile>,
    private readonly redis: RedisUser,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<DoctorRequest>();
    const user = request.user;
    if (!user?.userId) throw new UnauthorizedException('Chưa đăng nhập');
    // Phòng thủ nhiều lớp: kể cả khi metadata @Roles bị cấu hình sai, tài khoản
    // không phải doctor vẫn không đi qua được guard này.
    if (user.role !== UserRole.DOCTOR) throw new ForbiddenException('Tài khoản không phải bác sĩ');

    const cached = await this.redis.remember<DoctorCtx>(DOCTOR_CACHE.ctx(user.userId), DOCTOR_CACHE.ttlSeconds, async () => {
      const profile = await this.doctors.findOne({
        where: { userId: user.userId },
        select: { id: true, userId: true, isVerified: true, licenseNumber: true, specialties: { id: true } },
        relations: { specialties: true },
      });
      if (!profile?.isVerified || !profile.licenseNumber || profile.specialties.length === 0) {
        throw new ForbiddenException('Tài khoản bác sĩ chưa được xác minh chuyên khoa và giấy phép hành nghề');
      }
      return { id: profile.id, userId: profile.userId, specialtyIds: profile.specialties.map((s) => s.id) };
    });

    // Cache key đã theo userId, kiểm tra thêm để không bao giờ gán nhầm hồ sơ.
    if (cached.userId !== user.userId) throw new UnauthorizedException('Phiên bác sĩ không hợp lệ');
    user.doctor = cached;
    return true;
  }
}
