import type { MigrationInterface, QueryRunner } from 'typeorm';

export class SimplifyReceiptIssuer1786680000000 implements MigrationInterface {
  name = 'SimplifyReceiptIssuer1786680000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "receipts" RENAME COLUMN "professional_registration" TO "issuer_registration"',
    );
    await queryRunner.query(
      'ALTER TABLE "receipts" DROP COLUMN "professional_name"',
    );
    await queryRunner.query(
      'ALTER TABLE "receipts" DROP COLUMN "signature_image_url"',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "receipts" ADD COLUMN "signature_image_url" text',
    );
    await queryRunner.query(
      `ALTER TABLE "receipts" ADD COLUMN "professional_name" varchar(200) NOT NULL DEFAULT 'AEE Gama'`,
    );
    await queryRunner.query(
      'ALTER TABLE "receipts" ALTER COLUMN "professional_name" DROP DEFAULT',
    );
    await queryRunner.query(
      'ALTER TABLE "receipts" RENAME COLUMN "issuer_registration" TO "professional_registration"',
    );
  }
}
