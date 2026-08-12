import type { MigrationInterface, QueryRunner } from 'typeorm';

export class DropReceiptArtifacts1786593600000 implements MigrationInterface {
  name = 'DropReceiptArtifacts1786593600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "receipt_artifacts"');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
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
}
