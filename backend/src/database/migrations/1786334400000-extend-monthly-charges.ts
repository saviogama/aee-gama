import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ExtendMonthlyCharges1786334400000 implements MigrationInterface {
  name = 'ExtendMonthlyCharges1786334400000';

  async up(queryRunner: QueryRunner): Promise<void> {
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
      'CREATE INDEX "IDX_monthly_charges_reference_status_due" ON "monthly_charges" ("reference_month", "status", "due_date", "id")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_monthly_charges_plan_history" ON "monthly_charges" ("service_plan_id", "reference_month" DESC) WHERE "status" <> \'CANCELED\'',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "IDX_monthly_charges_plan_history"');
    await queryRunner.query(
      'DROP INDEX "IDX_monthly_charges_reference_status_due"',
    );
    await queryRunner.query('DROP TABLE "monthly_pauses"');
  }
}
