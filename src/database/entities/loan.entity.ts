import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { InterestRatePeriod } from '../../common/enums/interest-rate-period.enum';
import { LoanDirection } from '../../common/enums/loan-direction.enum';
import { LoanInterestModel } from '../../common/enums/loan-interest-model.enum';
import { AccountEntity } from './account.entity';
import { LoanPaymentEntity } from './loan-payment.entity';
import { UserEntity } from './user.entity';

@Entity({ name: 'loans' })
export class LoanEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'person_name', type: 'varchar', length: 255 })
  personName!: string;

  @Column({
    type: 'enum',
    enum: LoanDirection,
    enumName: 'loan_direction_enum',
  })
  direction!: LoanDirection;

  @Column({ name: 'principal_cents', type: 'bigint' })
  principalCents!: string;

  @Column({ name: 'loan_date', type: 'date' })
  loanDate!: string;

  @Column({ name: 'due_date', type: 'date', nullable: true })
  dueDate!: string | null;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @Column({
    name: 'interest_model',
    type: 'enum',
    enum: LoanInterestModel,
    enumName: 'loan_interest_model_enum',
    default: LoanInterestModel.NONE,
  })
  interestModel!: LoanInterestModel;

  @Column({
    name: 'interest_rate_percent',
    type: 'numeric',
    precision: 7,
    scale: 4,
    nullable: true,
  })
  interestRatePercent!: string | null;

  @Column({
    name: 'interest_rate_period',
    type: 'enum',
    enum: InterestRatePeriod,
    enumName: 'interest_rate_period_enum',
    nullable: true,
  })
  interestRatePeriod!: InterestRatePeriod | null;

  @Column({ name: 'term_months', type: 'int', nullable: true })
  termMonths!: number | null;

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

  @Column({ name: 'account_id', type: 'uuid', nullable: true })
  accountId!: string | null;

  @ManyToOne(() => UserEntity, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @ManyToOne(() => AccountEntity, { nullable: true })
  @JoinColumn({ name: 'account_id' })
  account?: AccountEntity | null;

  @OneToMany(() => LoanPaymentEntity, (payment) => payment.loan)
  payments?: LoanPaymentEntity[];
}
