import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBudgetTemplates1796000002000 implements MigrationInterface {
  name = 'AddBudgetTemplates1796000002000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "budget_templates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "initial_saving_cents" bigint, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "user_id" uuid NOT NULL, CONSTRAINT "UQ_budget_templates_user_id" UNIQUE ("user_id"), CONSTRAINT "PK_budget_templates_id" PRIMARY KEY ("id"), CONSTRAINT "CHK_budget_templates_initial_saving" CHECK ("initial_saving_cents" >= 0))`,
    );
    await queryRunner.query(
      `CREATE TABLE "budget_template_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "budgeted_cents" bigint NOT NULL, "template_id" uuid NOT NULL, "category_id" uuid NOT NULL, CONSTRAINT "uk_budget_template_item_category" UNIQUE ("template_id", "category_id"), CONSTRAINT "PK_budget_template_items_id" PRIMARY KEY ("id"), CONSTRAINT "CHK_budget_template_items_budgeted" CHECK ("budgeted_cents" > 0))`,
    );
    await queryRunner.query(
      `ALTER TABLE "budget_templates" ADD CONSTRAINT "FK_budget_templates_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "budget_template_items" ADD CONSTRAINT "FK_budget_template_items_template" FOREIGN KEY ("template_id") REFERENCES "budget_templates"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "budget_template_items" ADD CONSTRAINT "FK_budget_template_items_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "budget_template_items" DROP CONSTRAINT "FK_budget_template_items_category"`,
    );
    await queryRunner.query(
      `ALTER TABLE "budget_template_items" DROP CONSTRAINT "FK_budget_template_items_template"`,
    );
    await queryRunner.query(
      `ALTER TABLE "budget_templates" DROP CONSTRAINT "FK_budget_templates_user"`,
    );
    await queryRunner.query(`DROP TABLE "budget_template_items"`);
    await queryRunner.query(`DROP TABLE "budget_templates"`);
  }
}
