import { ApiProperty } from '@nestjs/swagger';

export class MonthlyBudgetAnalyticsDto {
  @ApiProperty({ example: 'b0b684cc-10eb-4f55-9be5-f84d0d4231b5' })
  monthlyBudgetId!: string;
  @ApiProperty({ example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1' })
  categoryId!: string;
  @ApiProperty({ example: 'Supermercado' })
  categoryName!: string;
  @ApiProperty({ example: 80000 })
  budgetedCents!: number;
  @ApiProperty({ example: 65000 })
  spentCents!: number;
  @ApiProperty({ example: 15000 })
  remainingCents!: number;
}
