import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { BudgetTemplateEntity } from './budget-template.entity';
import { CategoryEntity } from './category.entity';

@Entity({ name: 'budget_template_items' })
@Unique('uk_budget_template_item_category', ['templateId', 'categoryId'])
export class BudgetTemplateItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'budgeted_cents', type: 'bigint' })
  budgetedCents!: string;

  @Column({ name: 'template_id', type: 'uuid' })
  templateId!: string;

  @Column({ name: 'category_id', type: 'uuid' })
  categoryId!: string;

  @ManyToOne(() => BudgetTemplateEntity, (template) => template.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'template_id' })
  template!: BudgetTemplateEntity;

  @ManyToOne(() => CategoryEntity, { nullable: false })
  @JoinColumn({ name: 'category_id' })
  category!: CategoryEntity;
}
