import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateTransferDto {
  @ApiPropertyOptional({ example: 75000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountCents?: number;

  @ApiPropertyOptional({ example: 'Transferencia mensual' })
  @IsOptional()
  @IsString()
  description?: string;
}
