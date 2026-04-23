import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { CategoryEntity } from './category.entity';
import { MonthlyPeriodEntity } from './monthly-period.entity';

@Entity({ name: 'monthly_budgets' })
@Unique('uk_monthly_budget_period_category', ['monthlyPeriodId', 'categoryId'])
export class MonthlyBudgetEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'budgeted_cents', type: 'bigint' })
  budgetedCents!: string;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'NOW()',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
    default: () => 'NOW()',
  })
  updatedAt!: Date;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'monthly_period_id', type: 'uuid' })
  monthlyPeriodId!: string;

  @Column({ name: 'category_id', type: 'uuid' })
  categoryId!: string;

  @ManyToOne(() => MonthlyPeriodEntity, { nullable: false })
  @JoinColumn({ name: 'monthly_period_id' })
  monthlyPeriod!: MonthlyPeriodEntity;

  @ManyToOne(() => CategoryEntity, { nullable: false })
  @JoinColumn({ name: 'category_id' })
  category!: CategoryEntity;
}
