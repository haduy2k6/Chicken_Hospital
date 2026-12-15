import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const SIGNED_URL_TTL_SECONDS = 15 * 60;

// URL đã ký chỉ tốn CPU HMAC nhưng mỗi ảnh lại ký riêng; lịch sử bệnh án có thể
// có tới hàng chục ảnh + gradcam. Cache ngắn hạn + gộp request trùng giúp giảm
// mạnh số lần ký khi người dùng mở lại trang.
const SIGNED_URL_CACHE_MS = 5 * 60_000;
const SIGNED_URL_CACHE_MAX = 2_000;
const EXPIRY_SAFETY_MS = 30_000;

interface CachedUrl {
  url: string;
  ttlSeconds: number;
  expiresAt: number;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly signedCache = new Map<string, CachedUrl>();
  private readonly signing = new Map<string, Promise<string>>();

  constructor(config: ConfigService) {
    this.bucket = config.getOrThrow<string>('S3_BUCKET');
    this.s3 = new S3Client({
      region: config.get<string>('S3_REGION') ?? 'us-east-1',
      endpoint: config.get<string>('S3_ENDPOINT'),
      forcePathStyle: config.get<string>('S3_FORCE_PATH_STYLE') !== 'false',
      credentials: {
        accessKeyId: config.getOrThrow<string>('S3_ACCESS_KEY'),
        secretAccessKey: config.getOrThrow<string>('S3_SECRET_KEY'),
      },
    });
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.s3.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }

  signedUrl(key: string, ttlSeconds = SIGNED_URL_TTL_SECONDS): Promise<string> {
    const now = Date.now();
    const hit = this.signedCache.get(key);
    if (hit && hit.ttlSeconds === ttlSeconds && hit.expiresAt > now) return Promise.resolve(hit.url);

    const signingKey = `${ttlSeconds}:${key}`;
    const inFlight = this.signing.get(signingKey);
    if (inFlight) return inFlight;

    const lifetimeMs = Math.min(ttlSeconds * 1_000, SIGNED_URL_CACHE_MS) - EXPIRY_SAFETY_MS;
    const promise = getSignedUrl(this.s3, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn: ttlSeconds })
      .then((url) => {
        if (lifetimeMs > 0) this.remember(key, url, ttlSeconds, lifetimeMs);
        return url;
      })
      .finally(() => this.signing.delete(signingKey));

    this.signing.set(signingKey, promise);
    return promise;
  }

  private remember(key: string, url: string, ttlSeconds: number, lifetimeMs: number): void {
    this.signedCache.set(key, { url, ttlSeconds, expiresAt: Date.now() + lifetimeMs });
    if (this.signedCache.size <= SIGNED_URL_CACHE_MAX) return;

    const now = Date.now();
    for (const [k, value] of this.signedCache) {
      if (value.expiresAt <= now) this.signedCache.delete(k);
    }
    if (this.signedCache.size > SIGNED_URL_CACHE_MAX) {
      const oldest = this.signedCache.keys().next().value;
      if (oldest) this.signedCache.delete(oldest);
    }
  }

  async removeMany(keys: Array<string | null | undefined>): Promise<void> {
    const list = [...new Set(keys.filter((k): k is string => !!k))];
    if (!list.length) return;
    for (const key of list) {
      this.signedCache.delete(key);
      const suffix = `:${key}`;
      for (const signingKey of this.signing.keys()) {
        if (signingKey.endsWith(suffix)) this.signing.delete(signingKey);
      }
    }
    for (let i = 0; i < list.length; i += 1000) {
      const chunk = list.slice(i, i + 1000);
      try {
        await this.s3.send(
          new DeleteObjectsCommand({ Bucket: this.bucket, Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true } }),
        );
      } catch (err) {
        this.logger.warn(`Không xóa được ${chunk.length} object: ${(err as Error).message}`);
      }
    }
  }
}
