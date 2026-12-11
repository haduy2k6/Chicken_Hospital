import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity.js';

export interface AuditEntry {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown> | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectRepository(AuditLog) private readonly repo: Repository<AuditLog>) {}

  async log(entry: AuditEntry, manager?: EntityManager): Promise<void> {
    if (manager) {
      const repo = manager.getRepository(AuditLog);
      await repo.save(repo.create({ ...entry, metadata: entry.metadata ?? null }));
      return;
    }
    try {
      await this.repo.save(this.repo.create({ ...entry, metadata: entry.metadata ?? null }));
    } catch (err) {
      this.logger.warn(`Ghi audit log thất bại (${entry.action}): ${(err as Error).message}`);
    }
  }
}
