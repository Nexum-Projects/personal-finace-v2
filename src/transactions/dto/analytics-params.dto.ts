import { Transform, Type } from 'class-transformer';
import { IsDateString, IsIn, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class AnalyticsParamsDto {
  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @Type(() => String)
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @Type(() => String)
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    enum: ['day', 'week', 'month', 'year'],
    example: 'month',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? 'month' : String(value).toLowerCase(),
  )
  @IsIn(['day', 'week', 'month', 'year'])
  groupBy: 'day' | 'week' | 'month' | 'year' = 'month';
}
