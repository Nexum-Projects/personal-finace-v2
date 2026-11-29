import { AccountEntity } from './account.entity';
import { AuthTokenEntity } from './auth-token.entity';
import { CategoryEntity } from './category.entity';
import { InvitationEntity } from './invitation.entity';
import { LoanPaymentEntity } from './loan-payment.entity';
import { LoanEntity } from './loan.entity';
import { MonthlyBudgetEntity } from './monthly-budget.entity';
import { MonthlyPeriodEntity } from './monthly-period.entity';
import { PasswordResetTokenEntity } from './password-reset-token.entity';
import { SavingsGoalEntity } from './savings-goal.entity';
import { TransactionEntity } from './transaction.entity';
import { TransferEntity } from './transfer.entity';
import { UserEntity } from './user.entity';

export const databaseEntities = [
  UserEntity,
  AccountEntity,
  CategoryEntity,
  MonthlyPeriodEntity,
  MonthlyBudgetEntity,
  TransactionEntity,
  TransferEntity,
  PasswordResetTokenEntity,
  AuthTokenEntity,
  InvitationEntity,
  LoanEntity,
  LoanPaymentEntity,
  SavingsGoalEntity,
];

export {
  AccountEntity,
  AuthTokenEntity,
  CategoryEntity,
  InvitationEntity,
  LoanEntity,
  LoanPaymentEntity,
  MonthlyBudgetEntity,
  MonthlyPeriodEntity,
  PasswordResetTokenEntity,
  SavingsGoalEntity,
  TransactionEntity,
  TransferEntity,
  UserEntity,
};
