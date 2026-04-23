import { ApiProperty } from '@nestjs/swagger';
import { MonthlyPeriodEntity } from '../../database/entities';

export class MonthlyPeriodResponseDto {
  @ApiProperty({ example: 'cc72e559-5f98-40f1-9052-1d069e5fbfe1' })
  id!: string;
  @ApiProperty({ example: 2026 })
  year!: number;
  @ApiProperty({ example: 4 })
  month!: number;
  @ApiProperty({ example: 100000 })
  initialSavingCents!: number;
  @ApiProperty({ example: '2026-04-01T00:00:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-04-20T00:00:00.000Z' })
  updatedAt!: Date;
  @ApiProperty({ example: true })
  isActive!: boolean;

  static fromEntity(monthlyPeriod: MonthlyPeriodEntity): MonthlyPeriodResponseDto {
    return {
      id: monthlyPeriod.id,
      year: monthlyPeriod.year,
      month: monthlyPeriod.month,
      initialSavingCents: Number(monthlyPeriod.initialSavingCents),
      createdAt: monthlyPeriod.createdAt,
      updatedAt: monthlyPeriod.updatedAt,
      isActive: monthlyPeriod.isActive,
    };
  }
}
