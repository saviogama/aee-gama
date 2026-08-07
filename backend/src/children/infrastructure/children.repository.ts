import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { ChildStateConflictException } from '../domain/children.errors';
import { ChildEntity } from './child.entity';
import { GuardianEntity } from './guardian.entity';
import { PublicLinkEntity } from './public-link.entity';
import { hashPublicToken } from '../application/public-token-hash';

export type ChildProfileInput = {
  name: string;
  birthDate: string;
  guardian: { name: string; phone: string };
};

@Injectable()
export class ChildrenRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async list(input: {
    page: number;
    size: number;
    query?: string;
    archived: boolean;
  }) {
    const builder = this.dataSource
      .getRepository(ChildEntity)
      .createQueryBuilder('child')
      .innerJoinAndSelect('child.guardian', 'guardian')
      .leftJoinAndSelect('child.publicLink', 'publicLink')
      .where('child.archived = :archived', { archived: input.archived });
    if (input.query) {
      const escaped = input.query.replace(/[\\%_]/g, '\\$&');
      builder.andWhere("child.name ILIKE :query ESCAPE '\\'", {
        query: `%${escaped}%`,
      });
    }
    builder
      .addSelect('LOWER(child.name)', 'child_sort_name')
      .orderBy('child_sort_name', 'ASC')
      .addOrderBy('child.id', 'ASC');
    builder.skip(input.page * input.size).take(input.size);
    const [items, totalItems] = await builder.getManyAndCount();
    return { items, totalItems };
  }

  findById(id: string): Promise<ChildEntity | null> {
    return this.dataSource.getRepository(ChildEntity).findOne({
      where: { id },
      relations: { guardian: true, publicLink: true },
    });
  }

  create(input: ChildProfileInput, token: string): Promise<ChildEntity> {
    return this.dataSource.transaction(async (manager) => {
      const child = await manager.getRepository(ChildEntity).save({
        name: input.name,
        birthDate: input.birthDate,
        archived: false,
      });
      await manager
        .getRepository(GuardianEntity)
        .insert({ childId: child.id, ...input.guardian });
      await manager.getRepository(PublicLinkEntity).insert({
        childId: child.id,
        token,
        tokenHash: hashPublicToken(token),
        active: true,
        replacedAt: null,
        revokedAt: null,
      });
      return this.findByIdWith(manager, child.id) as Promise<ChildEntity>;
    });
  }

  update(id: string, input: ChildProfileInput): Promise<ChildEntity | null> {
    return this.dataSource.transaction(async (manager) => {
      const locked = await this.lockById(manager, id);
      if (!locked) return null;
      const child = await this.findByIdWith(manager, id);
      if (!child) return null;
      child.name = input.name;
      child.birthDate = input.birthDate;
      child.guardian.name = input.guardian.name;
      child.guardian.phone = input.guardian.phone;
      await manager.getRepository(ChildEntity).save(child);
      await manager.getRepository(GuardianEntity).save(child.guardian);
      return this.findByIdWith(manager, id);
    });
  }

  archive(id: string): Promise<ChildEntity | null> {
    return this.dataSource.transaction(async (manager) => {
      const child = await this.lockById(manager, id);
      if (!child) return null;
      if (child.archived) throw new ChildStateConflictException();
      child.archived = true;
      await manager.getRepository(ChildEntity).save(child);
      return this.findByIdWith(manager, id);
    });
  }

  deleteIfEligible(
    id: string,
    eligible: () => Promise<boolean>,
  ): Promise<'deleted' | 'missing' | 'archived' | 'ineligible'> {
    return this.dataSource.transaction(async (manager) => {
      const child = await this.lockById(manager, id);
      if (!child) return 'missing';
      if (child.archived) return 'archived';
      if (!(await eligible())) return 'ineligible';
      await manager.getRepository(ChildEntity).delete(id);
      return 'deleted';
    });
  }

  rotateLink(id: string, token: string): Promise<ChildEntity | null> {
    return this.dataSource.transaction(async (manager) => {
      const child = await this.lockById(manager, id);
      if (!child) return null;
      if (child.archived) throw new ChildStateConflictException();
      const link = await manager.getRepository(PublicLinkEntity).findOne({
        where: { childId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!link) throw new Error('Child public link invariant violated.');
      const now = new Date();
      link.token = token;
      link.tokenHash = hashPublicToken(token);
      link.active = true;
      link.replacedAt = now;
      link.revokedAt = null;
      link.createdAt = now;
      await manager.getRepository(PublicLinkEntity).save(link);
      return this.findByIdWith(manager, id);
    });
  }

  revokeLink(id: string): Promise<ChildEntity | null> {
    return this.dataSource.transaction(async (manager) => {
      const child = await this.lockById(manager, id);
      if (!child) return null;
      if (child.archived) throw new ChildStateConflictException();
      const link = await manager.getRepository(PublicLinkEntity).findOne({
        where: { childId: id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!link) throw new Error('Child public link invariant violated.');
      if (link.active) {
        link.active = false;
        link.revokedAt = new Date();
        await manager.getRepository(PublicLinkEntity).save(link);
      }
      return this.findByIdWith(manager, id);
    });
  }

  createToken(): string {
    return randomBytes(24).toString('base64url');
  }

  private lockById(
    manager: EntityManager,
    id: string,
  ): Promise<ChildEntity | null> {
    return manager
      .getRepository(ChildEntity)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  private findByIdWith(
    manager: EntityManager,
    id: string,
  ): Promise<ChildEntity | null> {
    return manager.getRepository(ChildEntity).findOne({
      where: { id },
      relations: { guardian: true, publicLink: true },
    });
  }
}
