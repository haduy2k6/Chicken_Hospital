import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { HttpException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import type { ProviderIdentity } from './auth.types.js';
import { UserRole } from '../entities/user.entity.js';

const identity: ProviderIdentity = {
  provider: 'google',
  providerId: 'g-1',
  name: 'Bác sĩ A',
  email: 'A@Example.com',
  avatar: 'https://example.com/a.png',
};

function setup() {
  const repo = {
    findOne: vi.fn(),
    create: vi.fn((data: object) => ({ ...data })),
    save: vi.fn(async (user: object) => ({ id: 'u1', ...user })),
  };
  const redis = {
    cacheUserProfile: vi.fn().mockResolvedValue(undefined),
    getCachedUserProfile: vi.fn().mockResolvedValue(null),
    storeRefreshToken: vi.fn().mockResolvedValue(undefined),
    rotateRefreshToken: vi.fn().mockResolvedValue(undefined),
    getRefreshTokenState: vi.fn(),
    isSessionActive: vi.fn().mockResolvedValue(true),
    acquireRefreshLock: vi.fn().mockResolvedValue('lock-token'),
    releaseRefreshLock: vi.fn().mockResolvedValue(undefined),
    revokeSession: vi.fn().mockResolvedValue(undefined),
    revokeAllSessions: vi.fn().mockResolvedValue(undefined),
  };
  const jwt = {
    signAsync: vi.fn(async (payload: { typ?: string }) => (payload.typ === 'access' ? 'access.jwt' : 'refresh.jwt')),
    verifyAsync: vi.fn(),
  };
  const accessCfg = {
    secret: 'access-secret',
    type: 'access',
    issuer: 'chicken-guy-api',
    audience: 'chicken-guy-web',
    signOptions: { expiresIn: '15m' as const },
  };
  const refreshCfg = {
    secret: 'refresh-secret',
    type: 'refresh',
    issuer: 'chicken-guy-api',
    audience: 'chicken-guy-refresh',
    expiresIn: 8 * 24 * 3600,
  };
  const service = new AuthService(repo as never, redis as never, jwt as never, accessCfg as never, refreshCfg as never);
  return { service, repo, redis, tokens: jwt };
}

describe('AuthService.signInWithProvider', () => {
  it('tạo user mới với vai trò patient rồi cache profile', async () => {
    const { service, repo, redis } = setup();
    repo.findOne.mockResolvedValue(null);

    const result = await service.signInWithProvider(identity);

    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({
      provider: 'google',
      providerId: 'g-1',
      activeRole: UserRole.PATIENT,
      email: 'a@example.com',
    }));
    expect(redis.cacheUserProfile).toHaveBeenCalledWith('u1', expect.objectContaining({ userId: 'u1', role: UserRole.PATIENT }), 300);
    expect(result).toEqual(expect.objectContaining({ userId: 'u1', role: UserRole.PATIENT, name: 'Bác sĩ A' }));
  });

  it('không hạ quyền doctor hiện có và chỉ cập nhật profile khi thay đổi', async () => {
    const { service, repo } = setup();
    repo.findOne.mockResolvedValue({
      id: 'u2',
      activeRole: UserRole.DOCTOR,
      name: 'Bác sĩ A',
      email: 'a@example.com',
      avatar: 'https://example.com/a.png',
    });

    const result = await service.signInWithProvider(identity);

    expect(repo.save).not.toHaveBeenCalled();
    expect(result.role).toBe(UserRole.DOCTOR);
  });
});

describe('AuthService.refresh', () => {
  it('xoay token khi token hiện tại hợp lệ', async () => {
    const { service, redis, tokens } = setup();
    tokens.verifyAsync.mockResolvedValue({ sub: 'u1', sid: 's1', sat: Math.floor(Date.now() / 1000) });
    redis.getRefreshTokenState.mockResolvedValue('current');

    const result = await service.refresh('old-refresh');

    expect(redis.rotateRefreshToken).toHaveBeenCalledWith('u1', 's1', 'refresh.jwt', 8 * 24 * 3600);
    expect(result).toEqual({ accessToken: 'access.jwt', refreshToken: 'refresh.jwt', role: UserRole.PATIENT });
  });

  it('chấp nhận token previous trong grace window', async () => {
    const { service, redis, tokens } = setup();
    tokens.verifyAsync.mockResolvedValue({ sub: 'u1', sid: 's1', sat: Math.floor(Date.now() / 1000) });
    redis.getRefreshTokenState.mockResolvedValue('previous');

    const result = await service.refresh('old-refresh');

    expect(redis.storeRefreshToken).toHaveBeenCalled();
    expect(result.accessToken).toBe('access.jwt');
  });

  it('thu hồi session khi token không hợp lệ', async () => {
    const { service, redis, tokens } = setup();
    tokens.verifyAsync.mockResolvedValue({ sub: 'u1', sid: 's1', sat: Math.floor(Date.now() / 1000) });
    redis.getRefreshTokenState.mockResolvedValue('invalid');

    await expect(service.refresh('bad-refresh')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(redis.revokeSession).toHaveBeenCalledWith('u1', 's1');
  });

  it('trả 429 khi không lấy được lock và token vẫn current', async () => {
    const { service, redis, tokens } = setup();
    tokens.verifyAsync.mockResolvedValue({ sub: 'u1', sid: 's1', sat: Math.floor(Date.now() / 1000) });
    redis.acquireRefreshLock.mockResolvedValue(null);
    redis.getRefreshTokenState.mockResolvedValue('current');

    await expect(service.refresh('old-refresh')).rejects.toBeInstanceOf(HttpException);
  });
});
