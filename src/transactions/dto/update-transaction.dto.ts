import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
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

  @ApiPropertyOptional({
    example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1',
    description:
      'Si se envía, la transacción pasa a esta categoría (mismo usuario, activa).',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
