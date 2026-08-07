import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { AdministratorEntity } from './administrator.entity';
import { RefreshSessionEntity } from './refresh-session.entity';

export type RefreshSessionInput = {
  tokenHash: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
};

@Injectable()
export class AuthRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  findAdministratorByUsername(
    username: string,
  ): Promise<AdministratorEntity | null> {
    return this.dataSource.getRepository(AdministratorEntity).findOneBy({
      username,
    });
  }

  findAdministratorById(id: string): Promise<AdministratorEntity | null> {
    return this.dataSource.getRepository(AdministratorEntity).findOneBy({ id });
  }

  async createLoginSession(
    administratorId: string,
    input: RefreshSessionInput,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await this.insertSession(manager, administratorId, null, input);
    });
  }

  async rotateSession(
    presentedTokenHash: string,
    replacement: RefreshSessionInput,
    now: Date,
  ): Promise<AdministratorEntity | null> {
    return this.dataSource.transaction(async (manager) => {
      const sessions = manager.getRepository(RefreshSessionEntity);
      const current = await sessions.findOne({
        where: { tokenHash: presentedTokenHash },
        lock: { mode: 'pessimistic_write' },
      });
      if (!current || current.revokedAt || current.expiresAt <= now)
        return null;

      current.revokedAt = now;
      current.rotatedAt = now;
      await sessions.save(current);
      await this.insertSession(
        manager,
        current.administratorId,
        current.id,
        replacement,
      );
      return manager.getRepository(AdministratorEntity).findOneBy({
        id: current.administratorId,
      });
    });
  }

  async revokeSession(tokenHash: string, now: Date): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const sessions = manager.getRepository(RefreshSessionEntity);
      const session = await sessions.findOne({
        where: { tokenHash },
        lock: { mode: 'pessimistic_write' },
      });
      if (!session || session.revokedAt) return;
      session.revokedAt = now;
      await sessions.save(session);
    });
  }

  private async insertSession(
    manager: EntityManager,
    administratorId: string,
    parentSessionId: string | null,
    input: RefreshSessionInput,
  ): Promise<void> {
    await manager.getRepository(RefreshSessionEntity).insert({
      administratorId,
      parentSessionId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      revokedAt: null,
      rotatedAt: null,
    });
  }
}
