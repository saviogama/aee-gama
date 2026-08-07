import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMonthlyCharges1786248001000 implements MigrationInterface {
  name = 'CreateMonthlyCharges1786248001000';

  async up(queryRunner: QueryRunner): Promise<void> {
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
    await queryRunner.query(`
      CREATE TABLE "monthly_charges" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "decision_id" uuid NOT NULL,
        "service_plan_id" uuid NOT NULL,
        "child_id" uuid NOT NULL,
        "reference_month" varchar(7) NOT NULL,
        "service_description" text NOT NULL,
        "planned_sessions" integer NOT NULL,
        "effective_sessions" integer NOT NULL,
        "total_amount" numeric(14,2) NOT NULL,
        "due_date" date NOT NULL,
        "status" varchar(16) NOT NULL DEFAULT 'OPEN',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_monthly_charges" PRIMARY KEY ("id"),
        CONSTRAINT "FK_monthly_charges_decision" FOREIGN KEY ("decision_id") REFERENCES "monthly_service_decisions"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_monthly_charges_plan" FOREIGN KEY ("service_plan_id") REFERENCES "service_plans"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_monthly_charges_child" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_monthly_charges_status" CHECK ("status" IN ('OPEN', 'PAID', 'CANCELED')),
        CONSTRAINT "CHK_monthly_charges_sessions" CHECK ("planned_sessions" >= 1 AND "effective_sessions" >= 1),
        CONSTRAINT "CHK_monthly_charges_amount" CHECK ("total_amount" > 0)
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_monthly_charges_decision" ON "monthly_charges" ("decision_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_monthly_charges_child" ON "monthly_charges" ("child_id")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "monthly_charges"');
    await queryRunner.query('DROP TABLE "monthly_service_decisions"');
  }
}
