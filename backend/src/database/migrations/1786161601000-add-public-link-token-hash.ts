import { createHash } from 'node:crypto';
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPublicLinkTokenHash1786161601000 implements MigrationInterface {
  name = 'AddPublicLinkTokenHash1786161601000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "public_links" ADD "token_hash" char(64)',
    );
    const links = (await queryRunner.query(
      'SELECT "id", "token" FROM "public_links"',
    )) as { id: string; token: string }[];
    for (const link of links) {
      const tokenHash = createHash('sha256').update(link.token).digest('hex');
      await queryRunner.query(
        'UPDATE "public_links" SET "token_hash" = $1 WHERE "id" = $2',
        [tokenHash, link.id],
      );
    }
    await queryRunner.query(
      'ALTER TABLE "public_links" ALTER COLUMN "token_hash" SET NOT NULL',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_public_links_token_hash" ON "public_links" ("token_hash")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "UQ_public_links_token_hash"');
    await queryRunner.query('ALTER TABLE "public_links" DROP "token_hash"');
  }
}
