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
    const repo = manager ? manager.getRepository(AuditLog) : this.repo;
    const record = repo.create({ ...entry, metadata: entry.metadata ?? null });

    if (manager) {
      await repo.save(record);
      return;
    }

    try {
      await this.repo.save(record);
    } catch (err) {
      this.logger.warn(`Ghi audit log thất bại (${entry.action}): ${(err as Error).message}`);
    }
  }
}
