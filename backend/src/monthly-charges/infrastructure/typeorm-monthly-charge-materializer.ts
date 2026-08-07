import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import {
  MonthlyChargeMaterializer,
  type ChargeMaterializationInput,
} from '../application/monthly-charge-materializer';
import { MonthlyChargeEntity } from './monthly-charge.entity';
import { MonthlyDecisionEntity } from './monthly-decision.entity';

@Injectable()
export class TypeormMonthlyChargeMaterializer extends MonthlyChargeMaterializer {
  async materialize(
    manager: EntityManager,
    input: ChargeMaterializationInput,
  ): Promise<'created' | 'existing'> {
    const inserted = await manager
      .createQueryBuilder()
      .insert()
      .into(MonthlyDecisionEntity)
      .values({
        servicePlanId: input.servicePlanId,
        referenceMonth: input.referenceMonth,
      })
      .orIgnore()
      .returning('id')
      .execute();
    const decisionId = inserted.identifiers[0]?.id as string | undefined;
    if (!decisionId) return 'existing';
    await manager.getRepository(MonthlyChargeEntity).insert({
      decisionId,
      servicePlanId: input.servicePlanId,
      childId: input.childId,
      referenceMonth: input.referenceMonth,
      serviceDescription: input.serviceDescription,
      plannedSessions: input.plannedSessions,
      effectiveSessions: input.plannedSessions,
      totalAmount: input.totalAmount,
      dueDate: input.dueDate,
      status: 'OPEN',
    });
    return 'created';
  }
}
