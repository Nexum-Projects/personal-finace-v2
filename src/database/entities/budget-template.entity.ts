import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { BudgetTemplateItemEntity } from './budget-template-item.entity';
import { UserEntity } from './user.entity';

@Entity({ name: 'budget_templates' })
@Unique('UQ_budget_templates_user_id', ['userId'])
export class BudgetTemplateEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'initial_saving_cents',
    type: 'bigint',
    nullable: true,
  })
  initialSavingCents!: string | null;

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

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @OneToMany(() => BudgetTemplateItemEntity, (item) => item.template)
  items!: BudgetTemplateItemEntity[];
}
