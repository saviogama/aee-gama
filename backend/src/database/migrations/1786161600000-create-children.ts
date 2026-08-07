import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateChildren1786161600000 implements MigrationInterface {
  name = 'CreateChildren1786161600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "children" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(200) NOT NULL,
        "birth_date" date NOT NULL,
        "archived" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_children" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "guardians" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "child_id" uuid NOT NULL,
        "name" varchar(200) NOT NULL,
        "phone" varchar(50) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_guardians" PRIMARY KEY ("id"),
        CONSTRAINT "uq_guardians_child" UNIQUE ("child_id"),
        CONSTRAINT "fk_guardians_child" FOREIGN KEY ("child_id")
          REFERENCES "children"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "public_links" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "child_id" uuid NOT NULL,
        "token" varchar(128) NOT NULL,
        "active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "replaced_at" timestamptz,
        "revoked_at" timestamptz,
        CONSTRAINT "pk_public_links" PRIMARY KEY ("id"),
        CONSTRAINT "uq_public_links_child" UNIQUE ("child_id"),
        CONSTRAINT "uq_public_links_token" UNIQUE ("token"),
        CONSTRAINT "fk_public_links_child" FOREIGN KEY ("child_id")
          REFERENCES "children"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "idx_children_archived_name" ON "children" ("archived", "name", "id")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "public_links"');
    await queryRunner.query('DROP TABLE "guardians"');
    await queryRunner.query('DROP TABLE "children"');
  }
}
