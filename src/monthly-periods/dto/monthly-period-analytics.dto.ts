import { ApiProperty } from '@nestjs/swagger';

export class MonthlyPeriodAnalyticsDto {
  @ApiProperty({ example: 'cc72e559-5f98-40f1-9052-1d069e5fbfe1' })
  monthlyPeriodId!: string;
  @ApiProperty({ example: 2026 })
  year!: number;
  @ApiProperty({ example: 4 })
  month!: number;
  @ApiProperty({ example: 100000 })
  initialSavingCents!: number;
  @ApiProperty({ example: 250000 })
  incomeCents!: number;
  @ApiProperty({ example: 180000 })
  expensesCents!: number;
  @ApiProperty({ example: -30000 })
  balanceCents!: number;
  @ApiProperty({ example: 70000 })
  finalSavingCents!: number;
  @ApiProperty({ example: 340000 })
  accumulatedSavingCents!: number;
}
