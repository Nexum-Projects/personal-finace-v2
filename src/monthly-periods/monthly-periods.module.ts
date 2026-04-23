import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '../auth/jwt.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  MonthlyPeriodEntity,
  TransactionEntity,
  UserEntity,
} from '../database/entities';
import { MonthlyPeriodsController } from './monthly-periods.controller';
import { MonthlyPeriodsService } from './monthly-periods.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([MonthlyPeriodEntity, UserEntity, TransactionEntity]),
  ],
  controllers: [MonthlyPeriodsController],
  providers: [MonthlyPeriodsService, JwtService, JwtAuthGuard],
})
export class MonthlyPeriodsModule {}
