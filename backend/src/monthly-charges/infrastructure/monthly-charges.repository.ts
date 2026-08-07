import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  DataSource,
  type EntityManager,
  type SelectQueryBuilder,
} from 'typeorm';
import { MonthlyDecisionPlanQuery } from '../../service-plans/application/monthly-decision-plan.query';
import { dueDate } from '../../time/business-calendar';
import {
  MonthlyChargePaymentWriter,
  type PaymentChargeSnapshot,
} from '../application/monthly-charge-payment-writer';
import { MonthlyChargeEntity } from './monthly-charge.entity';
import { MonthlyDecisionEntity } from './monthly-decision.entity';
import { MonthlyPauseEntity } from './monthly-pause.entity';

export type ChargeListInput = {
  page: number;
  size: number;
  month?: string;
  childId?: string;
  status?: 'OPEN' | 'PAID' | 'CANCELED';
  overdue?: boolean;
  paidMonth?: string;
  sort?: 'dueDate,asc' | 'dueDate,desc' | 'paidOn,asc' | 'paidOn,desc';
};

export type ChargeProjection = {
  id: string;
  childId: string;
  childName: string;
  referenceMonth: string;
  totalAmount: string;
  dueDate: string;
  status: 'OPEN' | 'PAID' | 'CANCELED';
  servicePlanId: string;
  serviceDescription: string;
  plannedSessions: number;
  effectiveSessions: number;
  paymentId: string | null;
  paymentPaidOn: string | null;
  paymentAmount: string | null;
  paymentCreatedAt: Date | null;
  receiptId: string | null;
  receiptNumber: string | null;
};

type HistorySuggestion = {
  servicePlanId: string;
  referenceMonth: string;
  effectiveSessions: number;
  totalAmount: string;
};

type DecisionResult =
  { kind: 'created'; id: string } | { kind: 'missing' | 'ineligible' };

@Injectable()
export class MonthlyChargesRepository extends MonthlyChargePaymentWriter {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly plans: MonthlyDecisionPlanQuery,
  ) {
    super();
  }

  async lockOpen(
    manager: EntityManager,
    id: string,
  ): Promise<'missing' | 'conflict' | PaymentChargeSnapshot> {
    const charge = await this.lockCharge(manager, id);
    if (!charge) return 'missing';
    if (charge.status !== 'OPEN') return 'conflict';
    const rows = (await manager.query(
      `SELECT
         charge."id",
         charge."child_id" AS "childId",
         child."name" AS "childName",
         guardian."name" AS "guardianName",
         charge."reference_month" AS "referenceMonth",
         charge."total_amount" AS "totalAmount",
         to_char(charge."due_date", 'YYYY-MM-DD') AS "dueDate",
         charge."service_plan_id" AS "servicePlanId",
         charge."service_description" AS "serviceDescription",
         charge."planned_sessions" AS "plannedSessions",
         charge."effective_sessions" AS "effectiveSessions"
       FROM "monthly_charges" charge
       INNER JOIN "children" child ON child."id" = charge."child_id"
       INNER JOIN "guardians" guardian ON guardian."child_id" = child."id"
       WHERE charge."id" = $1`,
      [id],
    )) as PaymentChargeSnapshot[];
    const snapshot = rows[0];
    return {
      ...snapshot,
      plannedSessions: Number(snapshot.plannedSessions),
      effectiveSessions: Number(snapshot.effectiveSessions),
    };
  }

  async markPaid(manager: EntityManager, id: string): Promise<void> {
    await manager
      .getRepository(MonthlyChargeEntity)
      .update({ id }, { status: 'PAID' });
  }

  async decisionState(
    servicePlanIds: string[],
    month: string,
  ): Promise<{
    decided: Set<string>;
    suggestions: Map<string, HistorySuggestion>;
  }> {
    if (servicePlanIds.length === 0) {
      return { decided: new Set(), suggestions: new Map() };
    }
    const decisions = (await this.dataSource.query(
      `SELECT "service_plan_id" AS "servicePlanId"
       FROM "monthly_service_decisions"
       WHERE "reference_month" = $1 AND "service_plan_id" = ANY($2::uuid[])`,
      [month, servicePlanIds],
    )) as { servicePlanId: string }[];
    const history = (await this.dataSource.query(
      `SELECT DISTINCT ON ("service_plan_id")
         "service_plan_id" AS "servicePlanId",
         "reference_month" AS "referenceMonth",
         "effective_sessions" AS "effectiveSessions",
         "total_amount" AS "totalAmount"
       FROM "monthly_charges"
       WHERE "service_plan_id" = ANY($1::uuid[])
         AND "reference_month" < $2
         AND "status" <> 'CANCELED'
       ORDER BY "service_plan_id", "reference_month" DESC`,
      [servicePlanIds, month],
    )) as HistorySuggestion[];
    return {
      decided: new Set(decisions.map((row) => row.servicePlanId)),
      suggestions: new Map(
        history.map((row) => [
          row.servicePlanId,
          { ...row, effectiveSessions: Number(row.effectiveSessions) },
        ]),
      ),
    };
  }

  confirm(
    servicePlanId: string,
    input: {
      referenceMonth: string;
      effectiveSessions: number;
      totalAmount: string;
    },
  ): Promise<DecisionResult> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await this.plans.lockEligibleOpenEnded(
        manager,
        servicePlanId,
        input.referenceMonth,
      );
      if (plan === 'missing' || plan === 'ineligible') return { kind: plan };
      const decisionId = await this.insertDecision(
        manager,
        servicePlanId,
        input.referenceMonth,
      );
      const charge = await manager.getRepository(MonthlyChargeEntity).save({
        decisionId,
        servicePlanId,
        childId: plan.childId,
        referenceMonth: input.referenceMonth,
        serviceDescription: plan.description,
        plannedSessions: plan.plannedSessions,
        effectiveSessions: input.effectiveSessions,
        totalAmount: input.totalAmount,
        dueDate: dueDate(input.referenceMonth, plan.dueDay),
        status: 'OPEN',
      });
      return { kind: 'created', id: charge.id };
    });
  }

  pause(
    servicePlanId: string,
    input: { referenceMonth: string; reason: string | null },
  ): Promise<DecisionResult> {
    return this.dataSource.transaction(async (manager) => {
      const plan = await this.plans.lockEligibleOpenEnded(
        manager,
        servicePlanId,
        input.referenceMonth,
      );
      if (plan === 'missing' || plan === 'ineligible') return { kind: plan };
      const decisionId = await this.insertDecision(
        manager,
        servicePlanId,
        input.referenceMonth,
      );
      const pause = await manager.getRepository(MonthlyPauseEntity).save({
        decisionId,
        servicePlanId,
        referenceMonth: input.referenceMonth,
        reason: input.reason,
      });
      return { kind: 'created', id: pause.id };
    });
  }

  findPause(id: string): Promise<MonthlyPauseEntity | null> {
    return this.dataSource.getRepository(MonthlyPauseEntity).findOneBy({ id });
  }

  async list(
    input: ChargeListInput,
    today: string,
  ): Promise<{ items: ChargeProjection[]; totalItems: number }> {
    const query = this.projectionQuery(today);
    if (input.month) query.andWhere('charge.reference_month = :month', input);
    if (input.childId) query.andWhere('charge.child_id = :childId', input);
    if (input.status) query.andWhere('charge.status = :status', input);
    if (input.overdue !== undefined) {
      query.andWhere(
        `(charge.status = 'OPEN' AND charge.due_date < :today) = :overdue`,
        { today, overdue: input.overdue },
      );
    }
    if (input.paidMonth) {
      query.andWhere("to_char(payment.paid_on, 'YYYY-MM') = :paidMonth", input);
    }
    const totalItems = await query.clone().getCount();
    this.order(query, input.sort);
    const rows = await query
      .offset(input.page * input.size)
      .limit(input.size)
      .getRawMany<ChargeProjection>();
    return { items: rows.map((row) => this.normalize(row)), totalItems };
  }

  async findProjection(
    id: string,
    today: string,
  ): Promise<ChargeProjection | null> {
    const row = await this.projectionQuery(today)
      .andWhere('charge.id = :id', { id })
      .getRawOne<ChargeProjection>();
    return row ? this.normalize(row) : null;
  }

  updateOpen(
    id: string,
    input: { effectiveSessions?: number; totalAmount?: string },
  ): Promise<'missing' | 'conflict' | 'updated'> {
    return this.dataSource.transaction(async (manager) => {
      const charge = await this.lockCharge(manager, id);
      if (!charge) return 'missing';
      if (charge.status !== 'OPEN') return 'conflict';
      if (input.effectiveSessions !== undefined)
        charge.effectiveSessions = input.effectiveSessions;
      if (input.totalAmount !== undefined)
        charge.totalAmount = input.totalAmount;
      await manager.getRepository(MonthlyChargeEntity).save(charge);
      return 'updated';
    });
  }

  cancelOpen(id: string): Promise<'missing' | 'conflict' | 'updated'> {
    return this.dataSource.transaction(async (manager) => {
      const charge = await this.lockCharge(manager, id);
      if (!charge) return 'missing';
      if (charge.status !== 'OPEN') return 'conflict';
      charge.status = 'CANCELED';
      await manager.getRepository(MonthlyChargeEntity).save(charge);
      return 'updated';
    });
  }

  async hasFinancialHistory(childId: string): Promise<boolean> {
    return (
      (await this.dataSource
        .getRepository(MonthlyChargeEntity)
        .count({ where: { childId } })) > 0
    );
  }

  private async insertDecision(
    manager: EntityManager,
    servicePlanId: string,
    referenceMonth: string,
  ): Promise<string> {
    const inserted = await manager
      .createQueryBuilder()
      .insert()
      .into(MonthlyDecisionEntity)
      .values({ servicePlanId, referenceMonth })
      .returning('id')
      .execute();
    return inserted.identifiers[0].id as string;
  }

  private projectionQuery(
    today: string,
  ): SelectQueryBuilder<MonthlyChargeEntity> {
    return this.dataSource
      .getRepository(MonthlyChargeEntity)
      .createQueryBuilder('charge')
      .innerJoin('children', 'child', 'child.id = charge.child_id')
      .leftJoin('payments', 'payment', 'payment.monthly_charge_id = charge.id')
      .leftJoin('receipts', 'receipt', 'receipt.payment_id = payment.id')
      .select('charge.id', 'id')
      .addSelect('charge.child_id', 'childId')
      .addSelect('child.name', 'childName')
      .addSelect('charge.reference_month', 'referenceMonth')
      .addSelect('charge.total_amount', 'totalAmount')
      .addSelect("to_char(charge.due_date, 'YYYY-MM-DD')", 'dueDate')
      .addSelect('charge.status', 'status')
      .addSelect('charge.service_plan_id', 'servicePlanId')
      .addSelect('charge.service_description', 'serviceDescription')
      .addSelect('charge.planned_sessions', 'plannedSessions')
      .addSelect('charge.effective_sessions', 'effectiveSessions')
      .addSelect(
        "charge.status = 'OPEN' AND charge.due_date < :today",
        'overdue',
      )
      .addSelect('payment.id', 'paymentId')
      .addSelect("to_char(payment.paid_on, 'YYYY-MM-DD')", 'paymentPaidOn')
      .addSelect('payment.amount', 'paymentAmount')
      .addSelect('payment.created_at', 'paymentCreatedAt')
      .addSelect('receipt.id', 'receiptId')
      .addSelect('receipt.receipt_number', 'receiptNumber')
      .setParameter('today', today);
  }

  private order(
    query: SelectQueryBuilder<MonthlyChargeEntity>,
    sort: ChargeListInput['sort'],
  ): void {
    if (sort?.startsWith('dueDate')) {
      query.orderBy('charge.due_date', sort.endsWith('desc') ? 'DESC' : 'ASC');
    } else if (sort?.startsWith('paidOn')) {
      query.orderBy('payment.paid_on', sort.endsWith('desc') ? 'DESC' : 'ASC');
    } else {
      query.orderBy('charge.due_date', 'ASC');
    }
    query.addOrderBy('charge.id', 'ASC');
  }

  private normalize(row: ChargeProjection): ChargeProjection {
    return {
      ...row,
      dueDate: String(row.dueDate),
      plannedSessions: Number(row.plannedSessions),
      effectiveSessions: Number(row.effectiveSessions),
      paymentCreatedAt: row.paymentCreatedAt
        ? new Date(row.paymentCreatedAt)
        : null,
    };
  }

  private lockCharge(
    manager: EntityManager,
    id: string,
  ): Promise<MonthlyChargeEntity | null> {
    return manager.getRepository(MonthlyChargeEntity).findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
  }
}
