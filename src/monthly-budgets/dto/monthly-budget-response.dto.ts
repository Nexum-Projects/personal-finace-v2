import { ApiProperty } from '@nestjs/swagger';
import { MonthlyBudgetEntity } from '../../database/entities';
import { CategorySummaryDto } from '../../transactions/dto/category-summary.dto';
import { MonthlyPeriodResponseDto } from '../../monthly-periods/dto/monthly-period-response.dto';

export class MonthlyBudgetResponseDto {
  @ApiProperty({ example: 'b0b684cc-10eb-4f55-9be5-f84d0d4231b5' })
  id!: string;
  @ApiProperty({ example: 80000 })
  budgetedCents!: number;
  @ApiProperty({ example: '2026-04-01T00:00:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-04-20T00:00:00.000Z' })
  updatedAt!: Date;
  @ApiProperty({ example: true })
  isActive!: boolean;
  @ApiProperty({ type: () => MonthlyPeriodResponseDto })
  monthlyPeriod!: MonthlyPeriodResponseDto;
  @ApiProperty({ type: () => CategorySummaryDto })
  category!: CategorySummaryDto;

  static fromEntity(monthlyBudget: MonthlyBudgetEntity): MonthlyBudgetResponseDto {
    return {
      id: monthlyBudget.id,
      budgetedCents: Number(monthlyBudget.budgetedCents),
      createdAt: monthlyBudget.createdAt,
      updatedAt: monthlyBudget.updatedAt,
      isActive: monthlyBudget.isActive,
      monthlyPeriod: MonthlyPeriodResponseDto.fromEntity(monthlyBudget.monthlyPeriod),
      category: CategorySummaryDto.fromEntity(monthlyBudget.category),
    };
  }
}
