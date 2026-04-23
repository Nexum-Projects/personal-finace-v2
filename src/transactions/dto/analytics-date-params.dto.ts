import { Type } from 'class-transformer';
import { IsDateString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class AnalyticsDateParamsDto {
  @ApiPropertyOptional({ example: '2026-04-01' })
  @IsOptional()
  @Type(() => String)
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-04-30' })
  @IsOptional()
  @Type(() => String)
  @IsDateString()
  endDate?: string;
}
