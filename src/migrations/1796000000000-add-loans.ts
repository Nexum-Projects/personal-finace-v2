import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLoans1796000000000 implements MigrationInterface {
  name = 'AddLoans1796000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."loan_direction_enum" AS ENUM('LENT', 'BORROWED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."loan_interest_model_enum" AS ENUM('NONE', 'FIXED_INSTALLMENT', 'ON_BALANCE')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."interest_rate_period_enum" AS ENUM('MONTHLY', 'ANNUAL')`,
    );
    await queryRunner.query(
      `CREATE TABLE "loans" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "person_name" character varying(255) NOT NULL, "direction" "public"."loan_direction_enum" NOT NULL, "principal_cents" bigint NOT NULL, "loan_date" date NOT NULL, "due_date" date, "note" text, "interest_model" "public"."loan_interest_model_enum" NOT NULL DEFAULT 'NONE', "interest_rate_percent" numeric(7,4), "interest_rate_period" "public"."interest_rate_period_enum", "term_months" integer, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "is_active" boolean NOT NULL DEFAULT true, "user_id" uuid NOT NULL, "account_id" uuid, CONSTRAINT "PK_loans_id" PRIMARY KEY ("id"), CONSTRAINT "CHK_loans_principal" CHECK ("principal_cents" > 0), CONSTRAINT "CHK_loans_rate" CHECK ("interest_model" = 'NONE' OR ("interest_rate_percent" >= 0 AND "interest_rate_period" IS NOT NULL)), CONSTRAINT "CHK_loans_term" CHECK ("interest_model" <> 'FIXED_INSTALLMENT' OR "term_months" > 0))`,
    );
    await queryRunner.query(
      `CREATE TABLE "loan_payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "amount_cents" bigint NOT NULL, "payment_date" date NOT NULL, "note" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "is_active" boolean NOT NULL DEFAULT true, "loan_id" uuid NOT NULL, "user_id" uuid NOT NULL, "account_id" uuid, CONSTRAINT "PK_loan_payments_id" PRIMARY KEY ("id"), CONSTRAINT "CHK_loan_payments_amount" CHECK ("amount_cents" > 0))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_loans_user_id" ON "loans" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_loan_payments_loan_id" ON "loan_payments" ("loan_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "loans" ADD CONSTRAINT "FK_loans_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "loans" ADD CONSTRAINT "FK_loans_account" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "loan_payments" ADD CONSTRAINT "FK_loan_payments_loan" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "loan_payments" ADD CONSTRAINT "FK_loan_payments_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "loan_payments" ADD CONSTRAINT "FK_loan_payments_account" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "loan_payments" DROP CONSTRAINT "FK_loan_payments_account"`,
    );
    await queryRunner.query(
      `ALTER TABLE "loan_payments" DROP CONSTRAINT "FK_loan_payments_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "loan_payments" DROP CONSTRAINT "FK_loan_payments_loan"`,
    );
    await queryRunner.query(
      `ALTER TABLE "loans" DROP CONSTRAINT "FK_loans_account"`,
    );
    await queryRunner.query(
      `ALTER TABLE "loans" DROP CONSTRAINT "FK_loans_user"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_loan_payments_loan_id"`);
    await queryRunner.query(`DROP INDEX "public"."idx_loans_user_id"`);
    await queryRunner.query(`DROP TABLE "loan_payments"`);
    await queryRunner.query(`DROP TABLE "loans"`);
    await queryRunner.query(`DROP TYPE "public"."interest_rate_period_enum"`);
    await queryRunner.query(`DROP TYPE "public"."loan_interest_model_enum"`);
    await queryRunner.query(`DROP TYPE "public"."loan_direction_enum"`);
  }
}
