import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import {
  DashboardServicePlanQuery,
  type DashboardServicePlanMetrics,
} from '../application/dashboard-service-plan.query';
import { nextMonth } from '../../time/business-calendar';

type MetricsRow = {
  activeServicePlans: string;
  activeServicePlansTrend: Array<{
    month: string;
    count: number | string;
  }> | null;
  provisionalRevenue: string;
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
      `WITH trend_months AS (
         SELECT
           generated::date AS "monthStart",
           (generated + interval '1 month')::date AS "nextMonthStart"
         FROM generate_series(
           ($1::date - interval '11 months')::date,
           $1::date,
           interval '1 month'
         ) AS generated
       )
       SELECT
         count(*) FILTER (
           WHERE "start_date" < $2::date
             AND "end_date" >= $1::date
             AND (
               "canceled_at" IS NULL
               OR ("canceled_at" AT TIME ZONE 'America/Sao_Paulo')::date >= $1::date
             )
         )::text AS "activeServicePlans",
         (
           SELECT json_agg(
             json_build_object(
               'month', to_char(trend_months."monthStart", 'YYYY-MM'),
               'count', (
                 SELECT count(*)::int
                 FROM "service_plans" AS trend_plans
                 WHERE trend_plans."start_date" < trend_months."nextMonthStart"
                   AND trend_plans."end_date" >= trend_months."monthStart"
                   AND (
                     trend_plans."canceled_at" IS NULL
                     OR (trend_plans."canceled_at" AT TIME ZONE 'America/Sao_Paulo')::date >= trend_months."monthStart"
                   )
               )
             )
             ORDER BY trend_months."monthStart"
           )
           FROM trend_months
         ) AS "activeServicePlansTrend",
         coalesce(sum("total_amount") FILTER (
           WHERE "status" = 'ACTIVE'
             AND "start_date" >= $1::date
             AND "start_date" < $2::date
             AND "total_amount" > 0
             AND EXISTS (
               SELECT 1 FROM "service_plan_sessions" session
               WHERE session."service_plan_id" = "service_plans"."id"
             )
             AND NOT EXISTS (
               SELECT 1 FROM "monthly_charges" charge
               WHERE charge."service_plan_id" = "service_plans"."id"
             )
         ), 0.00)::text AS "provisionalRevenue"
       FROM "service_plans"`,
      [monthStart, nextMonthStart],
    )) as MetricsRow[];
    const row = rows[0];
    return {
      activeServicePlans: Number(row?.activeServicePlans ?? 0),
      activeServicePlansTrend: (row?.activeServicePlansTrend ?? []).map(
        (point) => ({
          month: point.month,
          count: Number(point.count),
        }),
      ),
      provisionalRevenue: row?.provisionalRevenue ?? '0.00',
    };
  }
}
