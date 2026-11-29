import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '../auth/jwt.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  BudgetTemplateEntity,
  MonthlyBudgetEntity,
  MonthlyPeriodEntity,
  UserEntity,
} from '../database/entities';
import { BudgetTemplatesController } from './budget-templates.controller';
import { BudgetTemplatesService } from './budget-templates.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BudgetTemplateEntity,
      MonthlyPeriodEntity,
      MonthlyBudgetEntity,
      UserEntity,
    ]),
  ],
  controllers: [BudgetTemplatesController],
  providers: [BudgetTemplatesService, JwtService, JwtAuthGuard],
  exports: [BudgetTemplatesService],
})
export class BudgetTemplatesModule {}
