import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, Not } from 'typeorm';
import { MonthlyChargeMaterializer } from '../../monthly-charges/application/monthly-charge-materializer';
import {
  dueDate,
  nextMonth,
  referenceMonth,
} from '../../time/business-calendar';
import { ServicePlanEntity } from './service-plan.entity';

export type PersistedPlanInput = {
  childId: string;
  description: string;
  startDate: string;
  endDate: string | null;
  plannedSessions: number;
  defaultMonthlyAmount: string;
};

@Injectable()
export class ServicePlansRepository {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly charges: MonthlyChargeMaterializer,
  ) {}

  async list(input: {
    childId: string;
    page: number;
    size: number;
    archived: boolean;
  }): Promise<{ items: ServicePlanEntity[]; totalItems: number }> {
    const where = input.archived
      ? { childId: input.childId, status: 'ARCHIVED' as const }
      : { childId: input.childId, status: Not('ARCHIVED' as const) };
    const [items, totalItems] = await this.dataSource
      .getRepository(ServicePlanEntity)
      .findAndCount({
        where,
        order: { createdAt: 'DESC', id: 'ASC' },
        skip: input.page * input.size,
        take: input.size,
      });
    return { items, totalItems };
  }

  findById(id: string): Promise<ServicePlanEntity | null> {
    return this.dataSource.getRepository(ServicePlanEntity).findOneBy({ id });
  }

  findCurrentForChild(childId: string): Promise<ServicePlanEntity | null> {
    return this.dataSource.getRepository(ServicePlanEntity).findOneBy({
      childId,
      status: 'ACTIVE',
    });
  }

  create(input: PersistedPlanInput): Promise<ServicePlanEntity> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.getRepository(ServicePlanEntity).save({
        ...input,
        dueDay: Number(input.startDate.slice(8, 10)),
        status: 'ACTIVE',
        canceledAt: null,
        endedAt: null,
        archivedAt: null,
      });
      const month = referenceMonth(plan.startDate);
      await this.materialize(manager, plan, month);
      return plan;
    });
  }

  updateActive(
    id: string,
    input: Pick<
      PersistedPlanInput,
      'description' | 'endDate' | 'plannedSessions' | 'defaultMonthlyAmount'
    >,
  ): Promise<'missing' | 'conflict' | ServicePlanEntity> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await this.lock(manager, id);
      if (!plan) return 'missing';
      if (plan.status !== 'ACTIVE') return 'conflict';
      Object.assign(plan, input);
      return manager.getRepository(ServicePlanEntity).save(plan);
    });
  }

  transition(
    id: string,
    action: 'cancel' | 'archive',
  ): Promise<'missing' | 'conflict' | ServicePlanEntity> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await this.lock(manager, id);
      if (!plan) return 'missing';
      const now = new Date();
      if (action === 'cancel') {
        if (plan.status !== 'ACTIVE') return 'conflict';
        plan.status = 'CANCELED';
        plan.canceledAt = now;
      } else {
        if (plan.status !== 'ENDED' && plan.status !== 'CANCELED') {
          return 'conflict';
        }
        plan.status = 'ARCHIVED';
        plan.archivedAt = now;
      }
      return manager.getRepository(ServicePlanEntity).save(plan);
    });
  }

  async materializeFixedEnd(reference: string): Promise<{
    created: number;
    ended: number;
  }> {
    const candidates = await this.dataSource
      .getRepository(ServicePlanEntity)
      .find({
        where: { status: 'ACTIVE' },
        order: { id: 'ASC' },
      });
    let created = 0;
    let ended = 0;
    for (const candidate of candidates.filter(
      (plan) => plan.endDate !== null,
    )) {
      const result = await this.dataSource.transaction(async (manager) => {
        const plan = await this.lock(manager, candidate.id);
        if (!plan || plan.status !== 'ACTIVE' || !plan.endDate) {
          return { created: 0, ended: 0 };
        }
        const start = referenceMonth(plan.startDate);
        const final = referenceMonth(plan.endDate);
        if (reference < start) return { created: 0, ended: 0 };
        const through = reference < final ? reference : final;
        let count = 0;
        for (let month = start; month <= through; month = nextMonth(month)) {
          if ((await this.materialize(manager, plan, month)) === 'created')
            count += 1;
        }
        if (reference > final) {
          plan.status = 'ENDED';
          plan.endedAt = new Date();
          await manager.getRepository(ServicePlanEntity).save(plan);
          return { created: count, ended: 1 };
        }
        return { created: count, ended: 0 };
      });
      created += result.created;
      ended += result.ended;
    }
    return { created, ended };
  }

  private materialize(
    manager: EntityManager,
    plan: ServicePlanEntity,
    month: string,
  ): Promise<'created' | 'existing'> {
    return this.charges.materialize(manager, {
      servicePlanId: plan.id,
      childId: plan.childId,
      referenceMonth: month,
      serviceDescription: plan.description,
      plannedSessions: plan.plannedSessions,
      totalAmount: plan.defaultMonthlyAmount,
      dueDate: dueDate(month, plan.dueDay),
    });
  }

  private lock(
    manager: EntityManager,
    id: string,
  ): Promise<ServicePlanEntity | null> {
    return manager.getRepository(ServicePlanEntity).findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
  }
}
