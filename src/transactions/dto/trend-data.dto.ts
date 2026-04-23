import { ApiProperty } from '@nestjs/swagger';

export class TrendDataDto {
  @ApiProperty({ example: '2026-04-01' })
  date!: string;
  @ApiProperty({ example: 250000 })
  incomeCents!: number;
  @ApiProperty({ example: 175000 })
  expensesCents!: number;
  @ApiProperty({ example: 75000 })
  netAmountCents!: number;
  @ApiProperty({ example: 850000 })
  balanceCents!: number;
  @ApiProperty({ example: 75000 })
  savingsCents!: number;
}
