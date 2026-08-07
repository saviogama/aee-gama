import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePaymentsReceipts1786420800000 implements MigrationInterface {
  name = 'CreatePaymentsReceipts1786420800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "payments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "monthly_charge_id" uuid NOT NULL,
        "paid_on" date NOT NULL,
        "amount" numeric(14,2) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_payments" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_payments_amount" CHECK ("amount" > 0),
        CONSTRAINT "FK_payments_charge" FOREIGN KEY ("monthly_charge_id") REFERENCES "monthly_charges"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_payments_charge" ON "payments" ("monthly_charge_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_payments_paid_on" ON "payments" ("paid_on", "id")',
    );
    await queryRunner.query(`
      CREATE TABLE "receipts" (
        "id" varchar(64) NOT NULL,
        "payment_id" uuid NOT NULL,
        "receipt_number" varchar(64) NOT NULL,
        "child_name" varchar(200) NOT NULL,
        "guardian_name" varchar(200) NOT NULL,
        "reference_month" varchar(7) NOT NULL,
        "effective_sessions" integer NOT NULL,
        "service_description" text NOT NULL,
        "amount" numeric(14,2) NOT NULL,
        "paid_on" date NOT NULL,
        "professional_name" varchar(200) NOT NULL,
        "professional_registration" varchar(200),
        "signature_image_url" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_receipts" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_receipts_number" UNIQUE ("receipt_number"),
        CONSTRAINT "CHK_receipts_sessions" CHECK ("effective_sessions" >= 1),
        CONSTRAINT "CHK_receipts_amount" CHECK ("amount" > 0),
        CONSTRAINT "FK_receipts_payment" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_receipts_payment" ON "receipts" ("payment_id")',
    );
    await queryRunner.query(`
      CREATE TABLE "receipt_artifacts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "receipt_id" varchar(64) NOT NULL,
        "pdf_bytes" bytea NOT NULL,
        "pdf_sha256" char(64) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_receipt_artifacts" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_receipt_artifacts_bytes" CHECK (octet_length("pdf_bytes") > 0),
        CONSTRAINT "CHK_receipt_artifacts_hash" CHECK ("pdf_sha256" ~ '^[0-9a-f]{64}$'),
        CONSTRAINT "FK_receipt_artifacts_receipt" FOREIGN KEY ("receipt_id") REFERENCES "receipts"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_receipt_artifacts_receipt" ON "receipt_artifacts" ("receipt_id")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "receipt_artifacts"');
    await queryRunner.query('DROP TABLE "receipts"');
    await queryRunner.query('DROP TABLE "payments"');
  }
}
