import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '../auth/jwt.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  AccountEntity,
  SavingsGoalEntity,
  UserEntity,
} from '../database/entities';
import { TransactionsModule } from '../transactions/transactions.module';
import { SavingsGoalsController } from './savings-goals.controller';
import { SavingsGoalsService } from './savings-goals.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SavingsGoalEntity, AccountEntity, UserEntity]),
    TransactionsModule,
  ],
  controllers: [SavingsGoalsController],
  providers: [SavingsGoalsService, JwtService, JwtAuthGuard],
})
export class SavingsGoalsModule {}
