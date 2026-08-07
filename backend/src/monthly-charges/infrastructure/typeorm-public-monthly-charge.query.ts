import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { components } from '../../openapi/generated/schema';
import {
  type PublicChargeHistory,
  PublicMonthlyChargeQuery,
} from '../application/public-monthly-charge.query';

type OpenChargeRow = {
  referenceMonth: string;
  serviceDescription: string;
  totalAmount: string;
  dueDate: string;
};

type PaidChargeRow = OpenChargeRow & {
  paidOn: string;
  receiptId: string;
  receiptNumber: string;
};

@Injectable()
export class TypeormPublicMonthlyChargeQuery extends PublicMonthlyChargeQuery {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async findForChild(
    childId: string,
    businessDate: string,
  ): Promise<PublicChargeHistory> {
    const baseProjection = `
      SELECT
        charge."reference_month" AS "referenceMonth",
        charge."service_description" AS "serviceDescription",
        charge."total_amount" AS "totalAmount",
        charge."due_date"::text AS "dueDate"
      FROM "monthly_charges" charge
    `;
    const openCharges = (await this.dataSource.query(
      `${baseProjection}
       WHERE charge."child_id" = $1
         AND charge."status" = 'OPEN'
         AND charge."due_date" >= $2
       ORDER BY charge."due_date" ASC, charge."reference_month" ASC, charge."id" ASC
       LIMIT 1`,
      [childId, businessDate],
    )) as OpenChargeRow[];
    const overdueCharges = (await this.dataSource.query(
      `${baseProjection}
       WHERE charge."child_id" = $1
         AND charge."status" = 'OPEN'
         AND charge."due_date" < $2
       ORDER BY charge."due_date" ASC, charge."reference_month" ASC, charge."id" ASC`,
      [childId, businessDate],
    )) as OpenChargeRow[];
    const paidCharges = (await this.dataSource.query(
      `SELECT
         charge."reference_month" AS "referenceMonth",
         charge."service_description" AS "serviceDescription",
         charge."total_amount" AS "totalAmount",
         charge."due_date"::text AS "dueDate",
         payment."paid_on"::text AS "paidOn",
         receipt."id" AS "receiptId",
         receipt."receipt_number" AS "receiptNumber"
       FROM "monthly_charges" charge
       INNER JOIN "payments" payment ON payment."monthly_charge_id" = charge."id"
       INNER JOIN "receipts" receipt ON receipt."payment_id" = payment."id"
       WHERE charge."child_id" = $1
         AND charge."status" = 'PAID'
       ORDER BY payment."paid_on" DESC, charge."reference_month" DESC, charge."id" DESC`,
      [childId],
    )) as PaidChargeRow[];
    return {
      openCharges: openCharges.map((charge) => this.toOpenCharge(charge)),
      overdueCharges: overdueCharges.map((charge) => this.toOpenCharge(charge)),
      paidCharges: paidCharges.map((charge) => ({
        ...this.toOpenCharge(charge),
        paidOn: charge.paidOn,
        receipt: {
          id: charge.receiptId,
          receiptNumber: charge.receiptNumber,
        },
      })),
    };
  }

  private toOpenCharge(
    charge: OpenChargeRow,
  ): components['schemas']['PublicMonthlyCharge'] {
    return {
      referenceMonth: charge.referenceMonth,
      serviceDescription: charge.serviceDescription,
      totalAmount: { amount: charge.totalAmount, currency: 'BRL' },
      dueDate: charge.dueDate,
    };
  }
}
