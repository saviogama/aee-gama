import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import {
  MonthlyChargeMaterializer,
  type ChargeMaterializationInput,
} from '../application/monthly-charge-materializer';
import { MonthlyChargeEntity } from './monthly-charge.entity';

@Injectable()
export class TypeormMonthlyChargeMaterializer extends MonthlyChargeMaterializer {
  async materialize(
    manager: EntityManager,
    input: ChargeMaterializationInput,
  ): Promise<'created' | 'existing'> {
    const inserted = await manager
      .createQueryBuilder()
      .insert()
      .into(MonthlyChargeEntity)
      .values({ ...input, status: 'OPEN' })
      .orIgnore()
      .returning('id')
      .execute();
    return inserted.identifiers[0]?.id ? 'created' : 'existing';
  }
}
