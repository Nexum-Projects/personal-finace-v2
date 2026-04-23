import { ApiProperty } from '@nestjs/swagger';

export class AnalyticsSummaryDto {
  @ApiProperty({ example: 500000 })
  totalIncomeCents!: number;
  @ApiProperty({ example: 320000 })
  totalExpensesCents!: number;
  @ApiProperty({ example: 850000 })
  totalBalanceCents!: number;
  @ApiProperty({ example: 3 })
  totalAccounts!: number;
  @ApiProperty({ example: 180000 })
  netAmountCents!: number;
  @ApiProperty({ example: 12.75 })
  growthPercentage!: number;
  @ApiProperty({ example: 180000 })
  savingsCents!: number;
}
