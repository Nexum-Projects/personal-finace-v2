import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '../auth/jwt.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  CategoryEntity,
  MonthlyBudgetEntity,
  MonthlyPeriodEntity,
  TransactionEntity,
  UserEntity,
} from '../database/entities';
import { MonthlyBudgetsController } from './monthly-budgets.controller';
import { MonthlyBudgetsService } from './monthly-budgets.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MonthlyBudgetEntity,
      MonthlyPeriodEntity,
      CategoryEntity,
      TransactionEntity,
      UserEntity,
    ]),
  ],
  controllers: [MonthlyBudgetsController],
  providers: [MonthlyBudgetsService, JwtService, JwtAuthGuard],
})
export class MonthlyBudgetsModule {}
