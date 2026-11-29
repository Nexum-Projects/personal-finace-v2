import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSavingsGoals1796000001000 implements MigrationInterface {
  name = 'AddSavingsGoals1796000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."savings_goal_status_enum" AS ENUM('ACTIVE', 'ACHIEVED', 'CANCELLED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "savings_goals" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(255) NOT NULL, "target_amount_cents" bigint NOT NULL, "target_date" date, "priority" integer NOT NULL, "status" "public"."savings_goal_status_enum" NOT NULL DEFAULT 'ACTIVE', "cancelled_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "is_active" boolean NOT NULL DEFAULT true, "user_id" uuid NOT NULL, CONSTRAINT "PK_savings_goals_id" PRIMARY KEY ("id"), CONSTRAINT "CHK_savings_goals_target" CHECK ("target_amount_cents" > 0))`,
    );
    await queryRunner.query(
      `CREATE TABLE "savings_goal_accounts" ("goal_id" uuid NOT NULL, "account_id" uuid NOT NULL, CONSTRAINT "PK_savings_goal_accounts" PRIMARY KEY ("goal_id", "account_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_savings_goals_user_id" ON "savings_goals" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_savings_goal_accounts_account_id" ON "savings_goal_accounts" ("account_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "savings_goals" ADD CONSTRAINT "FK_savings_goals_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "savings_goal_accounts" ADD CONSTRAINT "FK_savings_goal_accounts_goal" FOREIGN KEY ("goal_id") REFERENCES "savings_goals"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "savings_goal_accounts" ADD CONSTRAINT "FK_savings_goal_accounts_account" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "savings_goal_accounts" DROP CONSTRAINT "FK_savings_goal_accounts_account"`,
    );
    await queryRunner.query(
      `ALTER TABLE "savings_goal_accounts" DROP CONSTRAINT "FK_savings_goal_accounts_goal"`,
    );
    await queryRunner.query(
      `ALTER TABLE "savings_goals" DROP CONSTRAINT "FK_savings_goals_user"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_savings_goal_accounts_account_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_savings_goals_user_id"`);
    await queryRunner.query(`DROP TABLE "savings_goal_accounts"`);
    await queryRunner.query(`DROP TABLE "savings_goals"`);
    await queryRunner.query(`DROP TYPE "public"."savings_goal_status_enum"`);
  }
}
