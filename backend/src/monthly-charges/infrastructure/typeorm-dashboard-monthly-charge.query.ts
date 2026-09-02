import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import {
  DashboardMonthlyChargeQuery,
  type DashboardMonthlyChargeMetrics,
} from '../application/dashboard-monthly-charge.query';

type MetricsRow = {
  expectedRevenue: string;
  openCharges: string;
  overdueCharges: string;
  paidChargesForMonth: string;
};

@Injectable()
export class TypeormDashboardMonthlyChargeQuery extends DashboardMonthlyChargeQuery {
  async metrics(
    manager: EntityManager,
    input: {
      referenceMonth: string;
      today: string;
      pendingEligiblePlanIds: string[];
    },
  ): Promise<DashboardMonthlyChargeMetrics> {
    const rows = (await manager.query(
      `WITH charge_metrics AS (
         SELECT
           coalesce(sum("total_amount") FILTER (WHERE "status" <> 'CANCELED'), 0.00)::text AS "expectedRevenue",
           count(*) FILTER (WHERE "status" = 'OPEN')::text AS "openCharges",
           count(*) FILTER (WHERE "status" = 'OPEN' AND "due_date" < $2::date)::text AS "overdueCharges",
           count(*) FILTER (WHERE "status" = 'PAID')::text AS "paidChargesForMonth"
         FROM "monthly_charges"
         WHERE "reference_month" = $1
       )
       SELECT * FROM charge_metrics`,
      [input.referenceMonth, input.today],
    )) as MetricsRow[];
    const row = rows[0];
    return {
      expectedRevenue: row?.expectedRevenue ?? '0.00',
      openCharges: Number(row?.openCharges ?? 0),
      overdueCharges: Number(row?.overdueCharges ?? 0),
      paidChargesForMonth: Number(row?.paidChargesForMonth ?? 0),
    };
  }
}
