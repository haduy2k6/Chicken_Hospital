import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, LessThan, Repository } from 'typeorm';
import { CircuitOpenError, ResilienceService, type ResiliencePolicy } from '@nestjs/resilience';
import { Redis } from '@upstash/redis';
import { AiAnalysis, AnalysisStatus } from '../entities/ai-analysis.entity.js';
import { UPSTASH_REDIS } from '../redis/redis.provider.js';
import { StorageService } from './storage.service.js';

export const MALIGNANT_LABEL = 'malignant';

export const gradcamKeyFor = (caseId: string, analysisId: string) => `cases/${caseId}/gradcam/${analysisId}.png`;
const GRADCAM_KEY_RE = /^cases\/[0-9a-f-]{36}\/gradcam\/[0-9a-f-]{36}\.png$/;

export interface AnalysisJob {
  analysisId: string;
  caseId: string;
  imageKey: string;
  mimeType: string;
}

export interface AiResult {
  analysis_id: string;
  status: 'completed' | 'failed';
  model_name?: string;
  model_version?: string;
  predicted_label?: string;
  probabilities?: Record<string, number>;
  risk_score?: number;
  gradcam_key?: string;
  raw_output?: Record<string, unknown>;
  error_message?: string;
}

interface RedisJobMeta {
  analysisId: string;
  caseId: string;
  imageKey: string;
  mimeType: string;
  subStatus: 'pending' | 'dispatched';
  dispatchedAt: number | null;
  retryCount: number;
  nextAttemptAt: number | null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const backoffMs = (attempt: number) => Math.round(Math.random() * Math.min(60_000, 5_000 * 2 ** (attempt - 1)));

const REDIS_QUEUE_KEY = 'ai:queue:jobs';
const REDIS_LOCK_KEY = 'ai:lock:dispatcher';
const REDIS_JOB_PREFIX = 'ai:job:';

@Injectable()
export class AiAnalysisService {
  private readonly logger = new Logger(AiAnalysisService.name);
  private readonly baseUrl: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly submitTimeoutMs: number;
  private readonly pacingMs: number;
  private readonly batchPerRun: number;
  private readonly resubmitCooldownMs: number;
  private readonly maxRetry: number;
  private readonly failAfterMs: number;
  private readonly circuitBaseMs: number;
  private readonly aiPolicy: ResiliencePolicy;
  private readonly healthTimeoutMs: number;
  private readonly lockTtlSec: number;
  private healthCheckPromise: Promise<boolean> | null = null;
  private readonly releaseLockScript: { exec(keys: string[], args: string[]): Promise<number> };

  private isWorkerActive = false;
  private inMemoryQueue: string[] = [];
  private inMemoryJobMeta = new Map<string, RedisJobMeta>();
  private reconciling = false;
  private lastStuckScanAt = 0;

  constructor(
    config: ConfigService,
    @InjectRepository(AiAnalysis) private readonly repo: Repository<AiAnalysis>,
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    @Inject(UPSTASH_REDIS) private readonly redis: Redis,
    resilience: ResilienceService,
  ) {
    const num = (key: string, fallback: number) => {
      const value = Number(config.get(key));
      return Number.isFinite(value) && value > 0 ? value : fallback;
    };
    this.baseUrl = config.get<string>('AI_SERVICE_URL')?.replace(/\/$/, '');
    this.apiKey = config.get<string>('AI_SERVICE_KEY');
    this.submitTimeoutMs = num('AI_SUBMIT_TIMEOUT_MS', 20_000);
    this.pacingMs = num('AI_DISPATCH_PACING_MS', 8_000);
    this.batchPerRun = Math.floor(num('AI_DISPATCH_BATCH_PER_RUN', 5));
    this.resubmitCooldownMs = num('AI_RESUBMIT_COOLDOWN_MS', 10 * 60 * 1000);
    this.maxRetry = Math.floor(num('AI_MAX_RETRY', 2));
    this.failAfterMs = num('AI_FAIL_AFTER_MS', 45 * 60 * 1000);
    this.circuitBaseMs = num('AI_CIRCUIT_BASE_OPEN_MS', 60_000);
    this.aiPolicy = resilience.create(
      {
        timeout: this.submitTimeoutMs,
        circuitBreaker: {
          failureRateThreshold: num('AI_CIRCUIT_FAILURE_RATE', 50),
          minimumCalls: Math.floor(num('AI_CIRCUIT_MIN_CALLS', 5)),
          slidingWindow: { type: 'count', size: 10 },
          openDuration: this.circuitBaseMs,
        },
      },
      'ai-dispatch',
    );
    this.healthTimeoutMs = num('AI_HEALTH_TIMEOUT_MS', 80_000);
    this.lockTtlSec = Math.max(1, Math.ceil(num('AI_DISPATCH_LOCK_TTL_SEC', 300)));
    this.releaseLockScript = this.redis.createScript<number>(
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
    );
  }


  private async redisPop(key: string): Promise<string | null> {
    try {
      const res = await this.redis.lpop<string>(key);
      return res ?? null;
    } catch {
      return null;
    }
  }
  private async acquireLock(key: string): Promise<string | null> {
    try {
      const token = randomUUID();
      const res = await this.redis.set(key, token, { nx: true, ex: this.lockTtlSec });
      return res === 'OK' ? token : null;
    } catch {
      return null;
    }
  }

  private async releaseLock(key: string, token: string): Promise<void> {
    try {
      await this.releaseLockScript.exec([key], [token]);
    } catch {
    }
  }

  private async getJobMeta(analysisId: string): Promise<RedisJobMeta | null> {
    try {
      const raw = await this.redis.get<string>(`${REDIS_JOB_PREFIX}${analysisId}`);
      if (raw) return typeof raw === 'string' ? JSON.parse(raw) : (raw as RedisJobMeta);
    } catch {
    }
    return this.inMemoryJobMeta.get(analysisId) ?? null;
  }

  private async saveJobMeta(analysisId: string, meta: RedisJobMeta): Promise<void> {
    this.inMemoryJobMeta.set(analysisId, meta);
    try {
      await this.redis.set(`${REDIS_JOB_PREFIX}${analysisId}`, JSON.stringify(meta), { ex: 86400 });
    } catch {
    }
  }

  private async deleteJobMeta(analysisId: string): Promise<void> {
    this.inMemoryJobMeta.delete(analysisId);
    try {
      await this.redis.del(`${REDIS_JOB_PREFIX}${analysisId}`);
    } catch {
    }
  }

  async checkHealth(): Promise<boolean> {
    if (!this.baseUrl) return false;
    if (this.healthCheckPromise) return this.healthCheckPromise;

    this.healthCheckPromise = (async () => {
      try {
        this.logger.log(`Thăm dò GET ${this.baseUrl}/health (timeout ${this.healthTimeoutMs}ms)`);
        const res = await fetch(`${this.baseUrl}/health`, {
          method: 'GET',
          signal: AbortSignal.timeout(this.healthTimeoutMs),
        });
        if (res.status === 200) {
          this.logger.log('AI Service /health OK.');
          return true;
        }
        this.logger.warn(`AI Service /health trả về HTTP ${res.status}`);
        return false;
      } catch (err) {
        this.logger.warn(`AI Service /health không phản hồi: ${(err as Error).message}`);
        return false;
      } finally {
        this.healthCheckPromise = null;
      }
    })();

    return this.healthCheckPromise;
  }


  submit(jobs: AnalysisJob[]): void {
    if (!jobs.length) return;
    this.logger.log(`Xếp ${jobs.length} job AI vào hàng đợi tuần tự Redis`);

    // Gom toàn bộ SET meta + RPUSH vào một pipeline: trước đây mỗi job là 2
    // round-trip Upstash, với 10 ảnh sẽ thành 20 round-trip ngay trong request.
    const pipeline = this.redis.pipeline();
    for (const job of jobs) {
      const meta: RedisJobMeta = {
        analysisId: job.analysisId,
        caseId: job.caseId,
        imageKey: job.imageKey,
        mimeType: job.mimeType,
        subStatus: 'pending',
        dispatchedAt: null,
        retryCount: 0,
        nextAttemptAt: null,
      };
      this.inMemoryJobMeta.set(job.analysisId, meta);
      this.inMemoryQueue.push(job.analysisId);
      pipeline.set(`${REDIS_JOB_PREFIX}${job.analysisId}`, JSON.stringify(meta), { ex: 86400 });
      pipeline.rpush(REDIS_QUEUE_KEY, job.analysisId);
    }

    void pipeline
      .exec()
      .catch((err) => this.logger.warn(`Lỗi ghi Redis queue: ${(err as Error).message}`))
      .then(() => this.triggerWorker())
      .catch((err) => this.logger.error(`submit() lỗi: ${(err as Error).message}`));
  }

  private async triggerWorker(): Promise<void> {
    if (this.isWorkerActive) return;

    const token = await this.acquireLock(REDIS_LOCK_KEY);
    if (!token) return;

    this.isWorkerActive = true;
    try {
      for (let sent = 0; sent < this.batchPerRun; sent++) {
        const next = await this.getNextJob();
        if (!next) break;

        const result = await this.dispatchOne(next.job, next.meta);
        if (result.type === 'circuit_trip') break;

        await sleep(this.pacingMs);
      }
    } catch (err) {
      this.logger.error(`Lỗi không mong muốn trong worker: ${(err as Error).message}`);
    } finally {
      this.isWorkerActive = false;
      await this.releaseLock(REDIS_LOCK_KEY, token);
    }
  }

  private jobOf(meta: RedisJobMeta): AnalysisJob {
    return {
      analysisId: meta.analysisId,
      caseId: meta.caseId,
      imageKey: meta.imageKey,
      mimeType: meta.mimeType,
    };
  }

  private canDispatch(meta: RedisJobMeta, now: number): boolean {
    if (meta.subStatus === 'pending') return true;
    if (meta.retryCount >= this.maxRetry) return false;
    const cooled = meta.dispatchedAt === null || now - meta.dispatchedAt >= this.resubmitCooldownMs;
    return cooled && (meta.nextAttemptAt === null || now >= meta.nextAttemptAt);
  }

  private async getNextJob(): Promise<{ job: AnalysisJob; meta: RedisJobMeta } | null> {
    const now = Date.now();

    while (true) {
      const poppedId = (await this.redisPop(REDIS_QUEUE_KEY)) || this.inMemoryQueue.shift();
      if (!poppedId) break;

      const meta = await this.getJobMeta(poppedId);
      if (!meta || !this.canDispatch(meta, now)) continue;

      const dbRow = await this.repo.findOne({ where: { id: poppedId }, select: { id: true, status: true } });
      if (dbRow?.status === AnalysisStatus.PROCESSING) return { job: this.jobOf(meta), meta };
      await this.deleteJobMeta(poppedId);
    }

    let stuck: AiAnalysis[] = [];
    if (now - this.lastStuckScanAt > 10_000) {
      this.lastStuckScanAt = now;
      stuck = await this.repo.find({
        where: { status: AnalysisStatus.PROCESSING },
        relations: { image: true },
        order: { createdAt: 'ASC' },
        take: 15,
        select: {
          id: true,
          caseId: true,
          status: true,
          createdAt: true,
          image: { id: true, storageKey: true, mimeType: true },
        },
      });
    }

    for (const a of stuck) {
      if (!a.image) continue;
      const meta = (await this.getJobMeta(a.id)) ?? {
        analysisId: a.id,
        caseId: a.caseId,
        imageKey: a.image.storageKey,
        mimeType: a.image.mimeType,
        subStatus: 'pending' as const,
        dispatchedAt: null,
        retryCount: 0,
        nextAttemptAt: null,
      };

      if (meta.subStatus === 'dispatched' && meta.retryCount >= this.maxRetry && now - (meta.dispatchedAt ?? 0) >= this.resubmitCooldownMs) {
        await this.markFailed(a.id, `Vượt quá số lần thử lại tối đa (${this.maxRetry} lần)`);
        continue;
      }
      if (!this.canDispatch(meta, now)) continue;
      if (meta.dispatchedAt === null && meta.retryCount === 0 && !this.inMemoryJobMeta.has(a.id)) {
        await this.saveJobMeta(a.id, meta);
      }
      return { job: this.jobOf(meta), meta };
    }

    return null;
  }

  private async dispatchOne(job: AnalysisJob, knownMeta?: RedisJobMeta): Promise<{ type: 'accepted' | 'circuit_trip' | 'fatal' | 'skipped'; error?: string }> {
    if (!this.baseUrl || !this.apiKey) {
      await this.markFailed(job.analysisId, 'AI_SERVICE_URL / AI_SERVICE_KEY chưa được cấu hình');
      return { type: 'fatal' };
    }

    const current = await this.repo.findOne({ where: { id: job.analysisId }, select: { id: true, status: true } });
    if (!current || current.status !== AnalysisStatus.PROCESSING) {
      await this.deleteJobMeta(job.analysisId);
      return { type: 'skipped' };
    }

    const meta = knownMeta ?? (await this.getJobMeta(job.analysisId)) ?? {
      ...job,
      subStatus: 'pending' as const,
      dispatchedAt: null,
      retryCount: 0,
      nextAttemptAt: null,
    };

    const retryable = async (error: string) => {
      meta.retryCount += 1;
      if (meta.retryCount >= this.maxRetry) {
        await this.markFailed(job.analysisId, `${error} (đã thử ${meta.retryCount} lần)`);
        return { type: 'fatal' as const };
      }
      const now = Date.now();
      meta.subStatus = 'dispatched';
      meta.dispatchedAt = meta.dispatchedAt ?? now;
      meta.nextAttemptAt = now + backoffMs(meta.retryCount);
      await this.saveJobMeta(job.analysisId, meta);
      return { type: 'circuit_trip' as const, error };
    };

    try {
      const status = await this.aiPolicy.execute(async () => {
        this.logger.log(`Gửi job AI ${job.analysisId} đến ${this.baseUrl}/jobs (lần gửi ${meta.retryCount + 1})`);
        const res = await fetch(`${this.baseUrl}/jobs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-AI-Key': this.apiKey ?? '' },
          body: JSON.stringify({
            analysis_id: job.analysisId,
            case_id: job.caseId,
            image_key: job.imageKey,
            mime_type: job.mimeType,
            gradcam_key: gradcamKeyFor(job.caseId, job.analysisId),
          }),
          signal: AbortSignal.timeout(this.submitTimeoutMs),
        });
        this.logger.log(`AI phản hồi job ${job.analysisId}: HTTP ${res.status}`);
        if (res.status === 202) return res.status;
        if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) return res.status;
        throw Object.assign(new Error(`Dịch vụ AI lỗi HTTP ${res.status}`), { status: res.status });
      });

      if (status === 202) {
        meta.subStatus = 'dispatched';
        meta.dispatchedAt = Date.now();
        meta.retryCount = 0;
        meta.nextAttemptAt = null;
        await this.saveJobMeta(job.analysisId, meta);
        return { type: 'accepted' };
      }

      await this.markFailed(job.analysisId, `Dịch vụ AI từ chối job (HTTP ${status})`);
      return { type: 'fatal' };
    } catch (err) {
      if (err instanceof CircuitOpenError) {
        this.logger.warn(`Circuit breaker AI đang mở, xóa yêu cầu AI ${job.analysisId}: ${err.message}`);
        await this.deleteAiRequest(job.analysisId);
        return { type: 'circuit_trip' as const, error: err.message };
      }
      const errorMsg = (err as Error).message;
      this.logger.warn(`Gửi job ${job.analysisId} thất bại: ${errorMsg}`);
      return retryable(errorMsg);
    }
  }


  async handleResult(dto: AiResult): Promise<void> {
    const analysis = await this.repo.findOne({
      where: { id: dto.analysis_id },
      select: { id: true, caseId: true, status: true },
    });

    if (!analysis) {
      if (dto.gradcam_key && GRADCAM_KEY_RE.test(dto.gradcam_key)) await this.storage.removeMany([dto.gradcam_key]);
      await this.deleteJobMeta(dto.analysis_id);
      return;
    }
    if (analysis.status === AnalysisStatus.COMPLETED) {
      await this.deleteJobMeta(dto.analysis_id);
      return;
    }

    if (dto.status === 'failed') {
      await this.markFailed(analysis.id, dto.error_message ?? 'Dịch vụ AI xử lý thất bại');
      await this.deleteJobMeta(analysis.id);
      return;
    }

    const raw =
      typeof dto.risk_score === 'number' ? dto.risk_score : (dto.probabilities?.[MALIGNANT_LABEL] ?? Number.NaN) * 100;
    if (!Number.isFinite(raw)) return this.markFailed(analysis.id, 'Dịch vụ AI không trả về điểm nguy cơ');
    if (!dto.model_name || !dto.model_version) {
      return this.markFailed(analysis.id, 'Dịch vụ AI không trả về tên/phiên bản model');
    }
    const riskScore = Math.min(100, Math.max(0, raw));

    const expected = gradcamKeyFor(analysis.caseId, analysis.id);
    const gradcamKey = dto.gradcam_key === expected ? expected : null;
    if (dto.gradcam_key && !gradcamKey) this.logger.warn(`Bỏ qua gradcam_key lạ cho analysis ${analysis.id}`);

    const probabilities = Object.fromEntries(
      Object.entries(dto.probabilities ?? {}).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)),
    ) as Record<string, number>;

    const res = await this.repo.update(
      {
        id: analysis.id,
        status: In([AnalysisStatus.PROCESSING, AnalysisStatus.FAILED]),
      },
      {
        status: AnalysisStatus.COMPLETED,
        riskScore,
        predictedLabel: dto.predicted_label?.slice(0, 100) ?? null,
        probabilities,
        gradcamStorageKey: gradcamKey,
        rawOutput: (dto.raw_output ?? null) as any,
        modelName: dto.model_name.slice(0, 100),
        modelVersion: dto.model_version.slice(0, 50),
        errorMessage: null,
      } as any,
    );

    await this.deleteJobMeta(analysis.id);

    if (!res.affected) {
      if (gradcamKey) await this.storage.removeMany([gradcamKey]);
      return;
    }
    await this.refreshCaseScore(analysis.caseId);
  }

  private async deleteAiRequest(analysisId: string): Promise<void> {
    this.inMemoryQueue = this.inMemoryQueue.filter((id) => id !== analysisId);
    await this.deleteJobMeta(analysisId);
    try {
      await this.repo.delete({ id: analysisId });
    } catch (err) {
      this.logger.error(`Không xóa được yêu cầu AI ${analysisId}: ${(err as Error).message}`);
    }
  }

  private async markFailed(analysisId: string, message: string): Promise<void> {
    try {
      await this.repo.update(
        { id: analysisId, status: AnalysisStatus.PROCESSING },
        { status: AnalysisStatus.FAILED, errorMessage: message.slice(0, 1000) },
      );
      await this.deleteJobMeta(analysisId);
    } catch (err) {
      this.logger.error(`Không cập nhật được trạng thái failed: ${(err as Error).message}`);
    }
  }


  @Cron('*/20 * * * * *')
  async reconcile(): Promise<void> {
    if (this.reconciling) return;
    this.reconciling = true;
    try {
      const now = Date.now();
      const failBefore = new Date(now - this.failAfterMs);

      await this.repo.update(
        {
          status: AnalysisStatus.PROCESSING,
          createdAt: LessThan(failBefore),
        },
        { status: AnalysisStatus.FAILED, errorMessage: `Quá thời gian xử lý (${Math.round(this.failAfterMs / 60_000)} phút)` },
      );

      const pendingCount = await this.repo.count({ where: { status: AnalysisStatus.PROCESSING } });
      if (pendingCount === 0) return;

      void this.triggerWorker();
    } catch (err) {
      this.logger.warn(`Đối soát AI gặp lỗi: ${(err as Error).message}`);
    } finally {
      this.reconciling = false;
    }
  }

  private async refreshCaseScore(caseId: string): Promise<void> {
    await this.dataSource.query(
      `UPDATE "medical_cases"
          SET "ai_risk_score" = (SELECT MAX("risk_score") FROM "ai_analyses" WHERE "case_id" = $1 AND "status" = 'completed')
        WHERE "id" = $1`,
      [caseId],
    );
  }
}
