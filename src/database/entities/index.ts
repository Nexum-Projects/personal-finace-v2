import { AccountEntity } from './account.entity';
import { AuthTokenEntity } from './auth-token.entity';
import { CategoryEntity } from './category.entity';
import { MonthlyBudgetEntity } from './monthly-budget.entity';
import { MonthlyPeriodEntity } from './monthly-period.entity';
import { PasswordResetTokenEntity } from './password-reset-token.entity';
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
];

export {
  AccountEntity,
  AuthTokenEntity,
  CategoryEntity,
  MonthlyBudgetEntity,
  MonthlyPeriodEntity,
  PasswordResetTokenEntity,
  TransactionEntity,
  TransferEntity,
  UserEntity,
};
