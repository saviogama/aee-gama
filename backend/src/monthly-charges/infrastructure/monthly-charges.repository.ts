import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  DataSource,
  type EntityManager,
  type SelectQueryBuilder,
} from 'typeorm';
import {
  MonthlyChargePaymentWriter,
  type PaymentChargeSnapshot,
} from '../application/monthly-charge-payment-writer';
import type { ChargeListInput } from '../application/monthly-charge-query';
import { MonthlyChargeEntity } from './monthly-charge.entity';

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
  effectiveSessions: number;
  paymentId: string | null;
  paymentPaidOn: string | null;
  paymentAmount: string | null;
  paymentCreatedAt: Date | null;
  receiptId: string | null;
  receiptNumber: string | null;
};

@Injectable()
export class MonthlyChargesRepository extends MonthlyChargePaymentWriter {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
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
         charge."effective_sessions" AS "effectiveSessions"
       FROM "monthly_charges" charge
       INNER JOIN "children" child ON child."id" = charge."child_id"
       INNER JOIN "guardians" guardian ON guardian."child_id" = child."id"
       WHERE charge."id" = $1`,
      [id],
    )) as PaymentChargeSnapshot[];
    const snapshot = rows[0]!;
    return {
      ...snapshot,
      effectiveSessions: Number(snapshot.effectiveSessions),
    };
  }

  async markPaid(manager: EntityManager, id: string): Promise<void> {
    await manager
      .getRepository(MonthlyChargeEntity)
      .update({ id }, { status: 'PAID' });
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
