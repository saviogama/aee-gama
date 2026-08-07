import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  type PublicChild,
  PublicChildResolver,
} from '../application/public-child-resolver';
import { hashPublicToken } from '../application/public-token-hash';
import { PublicLinkEntity } from './public-link.entity';

type PublicChildRow = {
  childId: string;
  childName: string;
  guardianName: string;
};

@Injectable()
export class TypeormPublicChildResolver extends PublicChildResolver {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async resolveActiveToken(token: string): Promise<PublicChild | null> {
    const row = await this.dataSource
      .getRepository(PublicLinkEntity)
      .createQueryBuilder('link')
      .innerJoin('link.child', 'child')
      .innerJoin('child.guardian', 'guardian')
      .select('child.id', 'childId')
      .addSelect('child.name', 'childName')
      .addSelect('guardian.name', 'guardianName')
      .where('link.tokenHash = :tokenHash', {
        tokenHash: hashPublicToken(token),
      })
      .andWhere('link.active = true')
      .andWhere('link.revokedAt IS NULL')
      .getRawOne<PublicChildRow>();
    return row
      ? {
          id: row.childId,
          childName: row.childName,
          guardianName: row.guardianName,
        }
      : null;
  }
}
