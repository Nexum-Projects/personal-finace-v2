import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AccountType } from '../../common/enums/account-type.enum';
import { UserEntity } from './user.entity';

@Entity({ name: 'accounts' })
export class AccountEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({
    name: 'account_type',
    type: 'enum',
    enum: AccountType,
    enumName: 'account_type_enum',
  })
  accountType!: AccountType;

  @Column({ name: 'initial_balance_cents', type: 'bigint' })
  initialBalanceCents!: string;

  @Column({ name: 'current_balance_cents', type: 'bigint' })
  currentBalanceCents!: string;

  @Column({ name: 'credit_limit_cents', type: 'bigint', nullable: true })
  creditLimitCents!: string | null;

  @Column({ name: 'statement_day', type: 'smallint', nullable: true })
  statementDay!: number | null;

  @Column({ name: 'payment_due_day', type: 'smallint', nullable: true })
  paymentDueDay!: number | null;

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
}
