import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { nextMonth } from '../../time/business-calendar';
import { DashboardPaymentQuery } from '../application/dashboard-payment.query';

@Injectable()
export class TypeormDashboardPaymentQuery extends DashboardPaymentQuery {
  async receivedRevenue(
    manager: EntityManager,
    referenceMonth: string,
  ): Promise<string> {
    const rows = (await manager.query(
      `SELECT coalesce(sum("amount"), 0.00)::text AS "receivedRevenue"
       FROM "payments"
       WHERE "paid_on" >= $1::date AND "paid_on" < $2::date`,
      [`${referenceMonth}-01`, `${nextMonth(referenceMonth)}-01`],
    )) as { receivedRevenue: string }[];
    return rows[0]?.receivedRevenue ?? '0.00';
  }
}
