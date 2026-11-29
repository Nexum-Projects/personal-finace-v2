import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** Campos de tarjeta de crédito; se ignoran en cuentas de otro tipo. `null` los borra al actualizar. */
export class CreditCardFieldsDto {
  @ApiPropertyOptional({ example: 1200000, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  creditLimitCents?: number | null;

  @ApiPropertyOptional({ example: 25, minimum: 1, maximum: 31, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  statementDay?: number | null;

  @ApiPropertyOptional({ example: 1, minimum: 1, maximum: 31, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  paymentDueDay?: number | null;
}
