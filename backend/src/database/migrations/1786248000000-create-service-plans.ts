import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateServicePlans1786248000000 implements MigrationInterface {
  name = 'CreateServicePlans1786248000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "service_plans" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "child_id" uuid NOT NULL,
        "description" text NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date,
        "due_day" smallint NOT NULL,
        "planned_sessions" integer NOT NULL,
        "default_monthly_amount" numeric(14,2) NOT NULL,
        "status" varchar(16) NOT NULL,
        "canceled_at" timestamptz,
        "ended_at" timestamptz,
        "archived_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_service_plans" PRIMARY KEY ("id"),
        CONSTRAINT "FK_service_plans_child" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_service_plans_status" CHECK ("status" IN ('ACTIVE', 'ENDED', 'CANCELED', 'ARCHIVED')),
        CONSTRAINT "CHK_service_plans_sessions" CHECK ("planned_sessions" >= 1),
        CONSTRAINT "CHK_service_plans_amount" CHECK ("default_monthly_amount" > 0),
        CONSTRAINT "CHK_service_plans_due_day" CHECK ("due_day" BETWEEN 1 AND 31)
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_service_plans_one_active_child" ON "service_plans" ("child_id") WHERE "status" = 'ACTIVE'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_service_plans_child_status" ON "service_plans" ("child_id", "status")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "service_plans"');
  }
}
