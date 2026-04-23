import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTransactionDto {
  @ApiProperty({ example: 2599 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountCents!: number;

  @ApiProperty({ example: 'Compra de supermercado' })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({ example: '2026-04-23' })
  @IsDateString()
  transactionDate!: string;

  @ApiProperty({ example: '53cf9c0b-42a4-482d-88f4-348a5874ea9c' })
  @IsUUID()
  accountId!: string;

  @ApiProperty({ example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1' })
  @IsUUID()
  categoryId!: string;
}
