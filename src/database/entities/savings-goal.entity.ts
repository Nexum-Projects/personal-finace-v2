import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { SavingsGoalStatus } from '../../common/enums/savings-goal-status.enum';
import { AccountEntity } from './account.entity';
import { UserEntity } from './user.entity';

@Entity({ name: 'savings_goals' })
export class SavingsGoalEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ name: 'target_amount_cents', type: 'bigint' })
  targetAmountCents!: string;

  @Column({ name: 'target_date', type: 'date', nullable: true })
  targetDate!: string | null;

  @Column({ type: 'int' })
  priority!: number;

  @Column({
    type: 'enum',
    enum: SavingsGoalStatus,
    enumName: 'savings_goal_status_enum',
    default: SavingsGoalStatus.ACTIVE,
  })
  status!: SavingsGoalStatus;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt!: Date | null;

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

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @ManyToMany(() => AccountEntity)
  @JoinTable({
    name: 'savings_goal_accounts',
    joinColumn: { name: 'goal_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'account_id', referencedColumnName: 'id' },
  })
  accounts!: AccountEntity[];
}
