import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CircuitBreakerPolicy } from '@nestjs/resilience';
import { AnalysisStatus } from '../entities/ai-analysis.entity.js';
import { AiAnalysisService } from './ai-analysis.service.js';

const baseJob = {
  analysisId: 'a1',
  caseId: 'c1',
  imageKey: 'cases/c1/images/i1.jpg',
  mimeType: 'image/jpeg',
};

function setup(configValues: Record<string, unknown> = {}) {
  const config = {
    get: vi.fn((key: string) => ({
      AI_SERVICE_URL: 'https://ai.test',
      AI_SERVICE_KEY: 'test-key',
      ...configValues,
    })[key]),
  };
  const repo = {
    findOne: vi.fn().mockResolvedValue({
      id: 'a1',
      caseId: 'c1',
      status: AnalysisStatus.PROCESSING,
    }),
    count: vi.fn().mockResolvedValue(1),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    find: vi.fn().mockResolvedValue([]),
  };
  const dataSource = { query: vi.fn().mockResolvedValue(undefined) };
  const storage = { signedUrl: vi.fn(), removeMany: vi.fn().mockResolvedValue(undefined) };
  const redis = {
    createScript: vi.fn(() => ({ exec: vi.fn().mockResolvedValue(1) })),
    set: vi.fn().mockResolvedValue('OK'),
    get: vi.fn().mockResolvedValue(null),
    del: vi.fn().mockResolvedValue(1),
    rpush: vi.fn().mockResolvedValue(1),
    lpop: vi.fn().mockResolvedValue(null),
    pipeline: vi.fn(() => ({ set: vi.fn(), exec: vi.fn().mockResolvedValue([]) })),
  };
  const resilience = {
    create: vi.fn(
      () =>
        new CircuitBreakerPolicy({
          name: 'test-ai-dispatch',
          minimumCalls: 5,
          failureRateThreshold: 50,
          slidingWindow: { type: 'count', size: 10 },
          openDuration: 60_000,
        }),
    ),
  };
  const service = new AiAnalysisService(
    config as never,
    repo as never,
    dataSource as never,
    storage as never,
    redis as never,
    resilience as never,
  );
  return { service, config, repo, dataSource, storage, redis };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AiAnalysisService.checkHealth', () => {
  it('dùng chung một request /health khi có nhiều lời gọi đồng thời và chờ đủ 80s', async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const fetchMock = vi.fn(() => new Promise((resolve) => setTimeout(() => resolve({ status: 200 }), 20)));
    vi.stubGlobal('fetch', fetchMock);
    const { service } = setup();

    const results = await Promise.all([
      (service as any).checkHealth(),
      (service as any).checkHealth(),
    ]);

    expect(results).toEqual([true, true]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(timeoutSpy).toHaveBeenCalledWith(80_000);
  });

  it('trả về false và cho phép thăm dò lại sau khi promise cũ kết thúc', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ status: 503 })
      .mockResolvedValueOnce({ status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const { service } = setup();

    expect(await (service as any).checkHealth()).toBe(false);
    expect(await (service as any).checkHealth()).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('AiAnalysisService.dispatchOne', () => {
  it('HTTP 202 đánh dấu đã gửi nhưng không tính retry', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ status: 202 });
    vi.stubGlobal('fetch', fetchMock);
    const { service } = setup();
    const meta = {
      ...baseJob,
      subStatus: 'dispatched' as const,
      dispatchedAt: Date.now() - 1_000,
      retryCount: 1,
      nextAttemptAt: 0,
    };
    vi.spyOn(service as any, 'getJobMeta').mockResolvedValue(meta);
    const saveJobMeta = vi.spyOn(service as any, 'saveJobMeta').mockResolvedValue(undefined);
    const markFailed = vi.spyOn(service as any, 'markFailed').mockResolvedValue(undefined);

    const result = await (service as any).dispatchOne(baseJob);

    expect(result).toEqual({ type: 'accepted' });
    expect(meta.retryCount).toBe(0);
    expect(meta.nextAttemptAt).toBeNull();
    expect(saveJobMeta).toHaveBeenCalledWith('a1', expect.objectContaining({ retryCount: 0 }));
    expect(markFailed).not.toHaveBeenCalled();
  });

  it('HTTP 503 mới tăng retryCount', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ status: 503 });
    vi.stubGlobal('fetch', fetchMock);
    const { service } = setup();
    const meta = {
      ...baseJob,
      subStatus: 'dispatched' as const,
      dispatchedAt: Date.now(),
      retryCount: 0,
      nextAttemptAt: null,
    };
    vi.spyOn(service as any, 'getJobMeta').mockResolvedValue(meta);
    vi.spyOn(service as any, 'saveJobMeta').mockResolvedValue(undefined);
    vi.spyOn(service as any, 'markFailed').mockResolvedValue(undefined);

    const result = await (service as any).dispatchOne(baseJob);

    expect(result.type).toBe('circuit_trip');
    expect(meta.retryCount).toBe(1);
    expect(meta.nextAttemptAt).toBeGreaterThan(Date.now());
  });

  it('circuit breaker mở thì xóa yêu cầu AI thay vì retry tiếp', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ status: 202 });
    vi.stubGlobal('fetch', fetchMock);
    const { service, repo } = setup();
    const meta = {
      ...baseJob,
      subStatus: 'dispatched' as const,
      dispatchedAt: Date.now() - 1_000,
      retryCount: 0,
      nextAttemptAt: null,
    };
    vi.spyOn(service as any, 'getJobMeta').mockResolvedValue(meta);
    (service as any).aiPolicy.trip();

    const result = await (service as any).dispatchOne(baseJob);

    expect(result.type).toBe('circuit_trip');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(repo.delete).toHaveBeenCalledWith({ id: 'a1' });
  });
});

describe('AiAnalysisService.reconcile', () => {
  it('không đánh thức AI khi không còn job PROCESSING', async () => {
    const { service, repo } = setup();
    repo.count.mockResolvedValue(0);
    const triggerWorker = vi.spyOn(service as any, 'triggerWorker').mockResolvedValue(undefined);

    await service.reconcile();

    expect(repo.update).toHaveBeenCalled();
    expect(repo.count).toHaveBeenCalledWith({ where: { status: AnalysisStatus.PROCESSING } });
    expect(triggerWorker).not.toHaveBeenCalled();
  });

  it('vẫn đánh thức AI khi còn job PROCESSING', async () => {
    const { service, repo } = setup();
    repo.count.mockResolvedValue(2);
    const triggerWorker = vi.spyOn(service as any, 'triggerWorker').mockResolvedValue(undefined);

    await service.reconcile();

    expect(triggerWorker).toHaveBeenCalledOnce();
  });
});
