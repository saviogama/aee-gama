import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuth1786075200000 implements MigrationInterface {
  name = 'CreateAuth1786075200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "administrators" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "username" varchar(100) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_administrators" PRIMARY KEY ("id"),
        CONSTRAINT "uq_administrators_username" UNIQUE ("username")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "refresh_sessions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "administrator_id" uuid NOT NULL,
        "token_hash" char(64) NOT NULL,
        "parent_session_id" uuid,
        "expires_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "revoked_at" timestamptz,
        "rotated_at" timestamptz,
        "ip_address" inet,
        "user_agent" varchar(255),
        CONSTRAINT "pk_refresh_sessions" PRIMARY KEY ("id"),
        CONSTRAINT "uq_refresh_sessions_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "uq_refresh_sessions_parent" UNIQUE ("parent_session_id"),
        CONSTRAINT "fk_refresh_sessions_administrator" FOREIGN KEY ("administrator_id")
          REFERENCES "administrators"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_refresh_sessions_parent" FOREIGN KEY ("parent_session_id")
          REFERENCES "refresh_sessions"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "idx_refresh_sessions_expires_at" ON "refresh_sessions" ("expires_at")',
    );
    await queryRunner.query(
      'CREATE INDEX "idx_refresh_sessions_revoked_at" ON "refresh_sessions" ("revoked_at")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "refresh_sessions"');
    await queryRunner.query('DROP TABLE "administrators"');
  }
}
