import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPublicHistoryLookups1786507200000 implements MigrationInterface {
  name = 'AddPublicHistoryLookups1786507200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE INDEX "IDX_monthly_charges_child_status_due" ON "monthly_charges" ("child_id", "status", "due_date", "reference_month", "id")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX "IDX_monthly_charges_child_status_due"',
    );
  }
}
