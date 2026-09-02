import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Not } from 'typeorm';
import { MonthlyChargeMaterializer } from '../../monthly-charges/application/monthly-charge-materializer';
import { dueDate, referenceMonth } from '../../time/business-calendar';
import { ServicePlanEntity } from './service-plan.entity';
import { ServicePlanSessionEntity } from './service-plan-session.entity';

export type ServicePlanRecord = ServicePlanEntity & { sessionDates: string[] };

export type PersistedPlanInput = {
  childId: string;
  description: string;
  startDate: string;
  endDate: string;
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
  }): Promise<{ items: ServicePlanRecord[]; totalItems: number }> {
    const where = input.archived
      ? { childId: input.childId, status: 'ARCHIVED' as const }
      : { childId: input.childId, status: Not('ARCHIVED' as const) };
    const [plans, totalItems] = await this.dataSource
      .getRepository(ServicePlanEntity)
      .findAndCount({
        where,
        order: { createdAt: 'DESC', id: 'ASC' },
        skip: input.page * input.size,
        take: input.size,
      });
    return { items: await this.withSessions(plans), totalItems };
  }

  async findById(id: string): Promise<ServicePlanRecord | null> {
    const plan = await this.dataSource
      .getRepository(ServicePlanEntity)
      .findOneBy({ id });
    return plan ? (await this.withSessions([plan]))[0]! : null;
  }

  async findCurrentForChild(
    childId: string,
  ): Promise<ServicePlanRecord | null> {
    const plan = await this.dataSource
      .getRepository(ServicePlanEntity)
      .findOneBy({ childId, status: 'ACTIVE' });
    return plan ? (await this.withSessions([plan]))[0]! : null;
  }

  create(input: PersistedPlanInput): Promise<ServicePlanRecord> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.getRepository(ServicePlanEntity).save({
        ...input,
        totalAmount: '0.00',
        status: 'ACTIVE',
        canceledAt: null,
        endedAt: null,
        archivedAt: null,
      });
      return Object.assign(plan, { sessionDates: [] });
    });
  }

  updateActive(
    id: string,
    input: {
      description: string;
      totalAmount: string;
      sessionDates: string[];
      today: string;
    },
  ): Promise<'missing' | 'conflict' | ServicePlanRecord> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await this.lock(manager, id);
      if (!plan) return 'missing';
      if (plan.status !== 'ACTIVE' || input.today > plan.endDate) {
        return 'conflict';
      }
      plan.description = input.description;
      plan.totalAmount = input.totalAmount;
      await manager.getRepository(ServicePlanEntity).save(plan);
      await manager
        .getRepository(ServicePlanSessionEntity)
        .delete({ servicePlanId: id });
      if (input.sessionDates.length > 0) {
        await manager.getRepository(ServicePlanSessionEntity).insert(
          input.sessionDates.map((sessionDate) => ({
            servicePlanId: id,
            sessionDate,
          })),
        );
      }
      return Object.assign(plan, { sessionDates: input.sessionDates });
    });
  }

  transition(
    id: string,
    action: 'cancel' | 'archive',
    today: string,
  ): Promise<'missing' | 'conflict' | ServicePlanRecord> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await this.lock(manager, id);
      if (!plan) return 'missing';
      const now = new Date();
      if (action === 'cancel') {
        if (plan.status !== 'ACTIVE' || today > plan.endDate) return 'conflict';
        plan.status = 'CANCELED';
        plan.canceledAt = now;
      } else {
        if (plan.status !== 'ENDED' && plan.status !== 'CANCELED') {
          return 'conflict';
        }
        plan.status = 'ARCHIVED';
        plan.archivedAt = now;
      }
      await manager.getRepository(ServicePlanEntity).save(plan);
      const sessions = await manager
        .getRepository(ServicePlanSessionEntity)
        .find({
          where: { servicePlanId: id },
          order: { sessionDate: 'ASC' },
        });
      return Object.assign(plan, {
        sessionDates: sessions.map((session) => session.sessionDate),
      });
    });
  }

  async closeExpired(today: string): Promise<{
    chargesCreated: number;
    plansEnded: number;
    plansEndedWithoutCharge: number;
  }> {
    const candidates = await this.dataSource
      .getRepository(ServicePlanEntity)
      .createQueryBuilder('plan')
      .where('plan.status = :status', { status: 'ACTIVE' })
      .andWhere('plan.end_date < :today', { today })
      .orderBy('plan.id', 'ASC')
      .getMany();
    let chargesCreated = 0;
    let plansEnded = 0;
    let plansEndedWithoutCharge = 0;
    for (const candidate of candidates) {
      const result = await this.dataSource.transaction(async (manager) => {
        const plan = await this.lock(manager, candidate.id);
        if (!plan || plan.status !== 'ACTIVE' || plan.endDate >= today) {
          return { charge: false, ended: false };
        }
        const effectiveSessions = await manager
          .getRepository(ServicePlanSessionEntity)
          .count({ where: { servicePlanId: plan.id } });
        let charge = false;
        if (effectiveSessions > 0 && Number(plan.totalAmount) > 0) {
          const month = referenceMonth(plan.startDate);
          charge =
            (await this.charges.materialize(manager, {
              servicePlanId: plan.id,
              childId: plan.childId,
              referenceMonth: month,
              serviceDescription: plan.description,
              effectiveSessions,
              totalAmount: plan.totalAmount,
              dueDate: dueDate(month),
            })) === 'created';
        }
        plan.status = 'ENDED';
        plan.endedAt = new Date();
        await manager.getRepository(ServicePlanEntity).save(plan);
        return { charge, ended: true };
      });
      if (!result.ended) continue;
      plansEnded += 1;
      if (result.charge) chargesCreated += 1;
      else plansEndedWithoutCharge += 1;
    }
    return { chargesCreated, plansEnded, plansEndedWithoutCharge };
  }

  private async withSessions(
    plans: ServicePlanEntity[],
  ): Promise<ServicePlanRecord[]> {
    if (plans.length === 0) return [];
    const sessions = await this.dataSource
      .getRepository(ServicePlanSessionEntity)
      .find({
        where: { servicePlanId: In(plans.map((plan) => plan.id)) },
        order: { sessionDate: 'ASC' },
      });
    const byPlan = new Map<string, string[]>();
    for (const session of sessions) {
      const dates = byPlan.get(session.servicePlanId) ?? [];
      dates.push(session.sessionDate);
      byPlan.set(session.servicePlanId, dates);
    }
    return plans.map((plan) =>
      Object.assign(plan, { sessionDates: byPlan.get(plan.id) ?? [] }),
    );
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
