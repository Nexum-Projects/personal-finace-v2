import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateTransactionDto {
  @ApiPropertyOptional({ example: 3100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountCents?: number;

  @ApiPropertyOptional({ example: 'Compra semanal' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: '2026-04-24' })
  @IsOptional()
  @IsDateString()
  transactionDate?: string;
}
