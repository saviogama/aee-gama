import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import { businessMonth, referenceMonth } from '../../time/business-calendar';
import {
  MonthlyDecisionPlanQuery,
  type MonthlyDecisionPlanSnapshot,
} from '../application/monthly-decision-plan.query';
import { ServicePlanEntity } from './service-plan.entity';

@Injectable()
export class TypeormMonthlyDecisionPlanQuery extends MonthlyDecisionPlanQuery {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async listEligibleOpenEnded(
    month: string,
  ): Promise<MonthlyDecisionPlanSnapshot[]> {
    const rows = await this.dataSource
      .getRepository(ServicePlanEntity)
      .createQueryBuilder('plan')
      .innerJoin('children', 'child', 'child.id = plan.child_id')
      .select('plan.id', 'id')
      .addSelect('plan.child_id', 'childId')
      .addSelect('child.name', 'childName')
      .addSelect('plan.description', 'description')
      .addSelect('plan.planned_sessions', 'plannedSessions')
      .addSelect('plan.default_monthly_amount', 'defaultMonthlyAmount')
      .addSelect('plan.due_day', 'dueDay')
      .where('plan.end_date IS NULL')
      .andWhere("to_char(plan.start_date, 'YYYY-MM') <= :month", { month })
      .andWhere(
        `(plan.canceled_at IS NULL OR to_char(plan.canceled_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') >= :month)`,
        { month },
      )
      .andWhere("plan.status IN ('ACTIVE', 'CANCELED', 'ARCHIVED')")
      .orderBy('child.name', 'ASC')
      .addOrderBy('plan.id', 'ASC')
      .getRawMany<MonthlyDecisionPlanSnapshot>();
    return rows.map((row) => ({
      ...row,
      plannedSessions: Number(row.plannedSessions),
      dueDay: Number(row.dueDay),
    }));
  }

  async lockEligibleOpenEnded(
    manager: EntityManager,
    servicePlanId: string,
    month: string,
  ): Promise<'missing' | 'ineligible' | MonthlyDecisionPlanSnapshot> {
    const plan = await manager.getRepository(ServicePlanEntity).findOne({
      where: { id: servicePlanId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!plan) return 'missing';
    const cancellationMonth = plan.canceledAt
      ? businessMonth(plan.canceledAt)
      : null;
    const eligible =
      plan.endDate === null &&
      referenceMonth(plan.startDate) <= month &&
      (cancellationMonth === null || month <= cancellationMonth) &&
      ['ACTIVE', 'CANCELED', 'ARCHIVED'].includes(plan.status);
    if (!eligible) return 'ineligible';
    const child = (await manager.query(
      'SELECT "name" FROM "children" WHERE "id" = $1',
      [plan.childId],
    )) as { name: string }[];
    return {
      id: plan.id,
      childId: plan.childId,
      childName: child[0]?.name ?? '',
      description: plan.description,
      plannedSessions: plan.plannedSessions,
      defaultMonthlyAmount: plan.defaultMonthlyAmount,
      dueDay: plan.dueDay,
    };
  }
}
