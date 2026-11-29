import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCreditCardFields1795990000000 implements MigrationInterface {
  name = 'AddCreditCardFields1795990000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "accounts" ADD "credit_limit_cents" bigint, ADD "statement_day" smallint, ADD "payment_due_day" smallint`,
    );
    await queryRunner.query(
      `ALTER TABLE "accounts" ADD CONSTRAINT "CHK_accounts_credit_limit" CHECK ("credit_limit_cents" IS NULL OR "credit_limit_cents" >= 0), ADD CONSTRAINT "CHK_accounts_statement_day" CHECK ("statement_day" IS NULL OR "statement_day" BETWEEN 1 AND 31), ADD CONSTRAINT "CHK_accounts_payment_due_day" CHECK ("payment_due_day" IS NULL OR "payment_due_day" BETWEEN 1 AND 31)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "accounts" DROP CONSTRAINT "CHK_accounts_payment_due_day", DROP CONSTRAINT "CHK_accounts_statement_day", DROP CONSTRAINT "CHK_accounts_credit_limit"`,
    );
    await queryRunner.query(
      `ALTER TABLE "accounts" DROP COLUMN "payment_due_day", DROP COLUMN "statement_day", DROP COLUMN "credit_limit_cents"`,
    );
  }
}
