import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateLoanPaymentDto {
  @ApiProperty({ example: 25000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  amountCents!: number;

  @ApiProperty({ example: '2026-12-15' })
  @IsDateString()
  paymentDate!: string;

  @ApiPropertyOptional({ example: '53cf9c0b-42a4-482d-88f4-348a5874ea9c' })
  @IsOptional()
  @IsUUID()
  accountId?: string | null;

  @ApiPropertyOptional({ example: 'Primer abono' })
  @IsOptional()
  @IsString()
  note?: string | null;
}
