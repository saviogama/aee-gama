import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CalendarMonthServicePlans1788249600000 implements MigrationInterface {
  name = 'CalendarMonthServicePlans1788249600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    const rows = (await queryRunner.query(`
      SELECT
        (SELECT count(*) FROM "refresh_sessions")::int AS "refreshSessions",
        (SELECT count(*) FROM "children")::int AS "children",
        (SELECT count(*) FROM "service_plans")::int AS "servicePlans",
        (SELECT count(*) FROM "monthly_charges")::int AS "monthlyCharges",
        (SELECT count(*) FROM "payments")::int AS "payments",
        (SELECT count(*) FROM "receipts")::int AS "receipts"
    `)) as Array<Record<string, number>>;
    const remaining = Object.values(rows[0] ?? {}).reduce(
      (total, count) => total + Number(count),
      0,
    );
    if (remaining > 0) {
      throw new Error(
        'Calendar-month migration requires the guarded domain-data purge first.',
      );
    }

    await queryRunner.query(
      'ALTER TABLE "monthly_charges" DROP CONSTRAINT "FK_monthly_charges_decision"',
    );
    await queryRunner.query('DROP INDEX "UQ_monthly_charges_decision"');
    await queryRunner.query(
      'ALTER TABLE "monthly_charges" DROP CONSTRAINT "CHK_monthly_charges_sessions"',
    );
    await queryRunner.query(
      'ALTER TABLE "monthly_charges" DROP COLUMN "decision_id"',
    );
    await queryRunner.query(
      'ALTER TABLE "monthly_charges" DROP COLUMN "planned_sessions"',
    );
    await queryRunner.query(
      'ALTER TABLE "monthly_charges" ADD CONSTRAINT "CHK_monthly_charges_sessions" CHECK ("effective_sessions" >= 1)',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_monthly_charges_plan" ON "monthly_charges" ("service_plan_id")',
    );

    await queryRunner.query('DROP TABLE "monthly_pauses"');
    await queryRunner.query('DROP TABLE "monthly_service_decisions"');

    await queryRunner.query(
      'ALTER TABLE "service_plans" DROP CONSTRAINT "CHK_service_plans_sessions"',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" DROP CONSTRAINT "CHK_service_plans_amount"',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" DROP CONSTRAINT "CHK_service_plans_due_day"',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" DROP COLUMN "planned_sessions"',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" DROP COLUMN "due_day"',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" RENAME COLUMN "default_monthly_amount" TO "total_amount"',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ALTER COLUMN "total_amount" SET DEFAULT 0.00',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ALTER COLUMN "end_date" SET NOT NULL',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ADD CONSTRAINT "CHK_service_plans_amount" CHECK ("total_amount" >= 0)',
    );

    await queryRunner.query(`
      CREATE TABLE "service_plan_sessions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "service_plan_id" uuid NOT NULL,
        "session_date" date NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_service_plan_sessions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_service_plan_sessions_plan" FOREIGN KEY ("service_plan_id") REFERENCES "service_plans"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_service_plan_sessions_plan_date" ON "service_plan_sessions" ("service_plan_id", "session_date")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DELETE FROM "receipts"');
    await queryRunner.query('DELETE FROM "payments"');
    await queryRunner.query('DELETE FROM "monthly_charges"');
    await queryRunner.query('DELETE FROM "service_plan_sessions"');
    await queryRunner.query('DELETE FROM "service_plans"');

    await queryRunner.query('DROP TABLE "service_plan_sessions"');
    await queryRunner.query('DROP INDEX "UQ_monthly_charges_plan"');
    await queryRunner.query(
      'ALTER TABLE "monthly_charges" DROP CONSTRAINT "CHK_monthly_charges_sessions"',
    );
    await queryRunner.query(
      'ALTER TABLE "monthly_charges" ADD COLUMN "planned_sessions" integer NOT NULL',
    );

    await queryRunner.query(`
      CREATE TABLE "monthly_service_decisions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "service_plan_id" uuid NOT NULL,
        "reference_month" varchar(7) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_monthly_service_decisions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_monthly_decisions_plan" FOREIGN KEY ("service_plan_id") REFERENCES "service_plans"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_monthly_decisions_month" CHECK ("reference_month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_monthly_decisions_plan_month" ON "monthly_service_decisions" ("service_plan_id", "reference_month")',
    );
    await queryRunner.query(
      'ALTER TABLE "monthly_charges" ADD COLUMN "decision_id" uuid NOT NULL',
    );
    await queryRunner.query(
      'ALTER TABLE "monthly_charges" ADD CONSTRAINT "FK_monthly_charges_decision" FOREIGN KEY ("decision_id") REFERENCES "monthly_service_decisions"("id") ON DELETE RESTRICT',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_monthly_charges_decision" ON "monthly_charges" ("decision_id")',
    );
    await queryRunner.query(
      'ALTER TABLE "monthly_charges" ADD CONSTRAINT "CHK_monthly_charges_sessions" CHECK ("planned_sessions" >= 1 AND "effective_sessions" >= 1)',
    );
    await queryRunner.query(`
      CREATE TABLE "monthly_pauses" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "decision_id" uuid NOT NULL,
        "service_plan_id" uuid NOT NULL,
        "reference_month" varchar(7) NOT NULL,
        "reason" varchar(500),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_monthly_pauses" PRIMARY KEY ("id"),
        CONSTRAINT "FK_monthly_pauses_decision" FOREIGN KEY ("decision_id") REFERENCES "monthly_service_decisions"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_monthly_pauses_plan" FOREIGN KEY ("service_plan_id") REFERENCES "service_plans"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_monthly_pauses_decision" ON "monthly_pauses" ("decision_id")',
    );

    await queryRunner.query(
      'ALTER TABLE "service_plans" DROP CONSTRAINT "CHK_service_plans_amount"',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ALTER COLUMN "end_date" DROP NOT NULL',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ALTER COLUMN "total_amount" DROP DEFAULT',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" RENAME COLUMN "total_amount" TO "default_monthly_amount"',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ADD COLUMN "due_day" smallint NOT NULL',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ADD COLUMN "planned_sessions" integer NOT NULL',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ADD CONSTRAINT "CHK_service_plans_sessions" CHECK ("planned_sessions" >= 1)',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ADD CONSTRAINT "CHK_service_plans_amount" CHECK ("default_monthly_amount" > 0)',
    );
    await queryRunner.query(
      'ALTER TABLE "service_plans" ADD CONSTRAINT "CHK_service_plans_due_day" CHECK ("due_day" BETWEEN 1 AND 31)',
    );
  }
}
