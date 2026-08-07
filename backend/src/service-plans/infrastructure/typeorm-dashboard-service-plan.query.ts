import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import {
  DashboardServicePlanQuery,
  type DashboardServicePlanMetrics,
} from '../application/dashboard-service-plan.query';
import { nextMonth } from '../../time/business-calendar';

type MetricsRow = {
  activeServicePlans: string;
  pendingEligiblePlanIds: string[] | null;
};

@Injectable()
export class TypeormDashboardServicePlanQuery extends DashboardServicePlanQuery {
  async metrics(
    manager: EntityManager,
    referenceMonth: string,
  ): Promise<DashboardServicePlanMetrics> {
    const monthStart = `${referenceMonth}-01`;
    const nextMonthStart = `${nextMonth(referenceMonth)}-01`;
    const rows = (await manager.query(
      `SELECT
         count(*) FILTER (
           WHERE "start_date" < $2::date
             AND ("end_date" IS NULL OR "end_date" >= $1::date)
             AND (
               "canceled_at" IS NULL
               OR ("canceled_at" AT TIME ZONE 'America/Sao_Paulo')::date >= $1::date
             )
         )::text AS "activeServicePlans",
         array_agg("id" ORDER BY "id") FILTER (
           WHERE "end_date" IS NULL
             AND "start_date" < $2::date
             AND (
               "canceled_at" IS NULL
               OR ("canceled_at" AT TIME ZONE 'America/Sao_Paulo')::date >= $1::date
             )
             AND "status" IN ('ACTIVE', 'CANCELED', 'ARCHIVED')
         ) AS "pendingEligiblePlanIds"
       FROM "service_plans"`,
      [monthStart, nextMonthStart],
    )) as MetricsRow[];
    const row = rows[0];
    return {
      activeServicePlans: Number(row?.activeServicePlans ?? 0),
      pendingEligiblePlanIds: row?.pendingEligiblePlanIds ?? [],
    };
  }
}
