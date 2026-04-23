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

export class CreateTransferDto {
  @ApiProperty({ example: 50000 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amountCents!: number;

  @ApiProperty({ example: 'Transferencia a cuenta de ahorros' })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({ example: '2026-04-23' })
  @IsDateString()
  transferDate!: string;

  @ApiProperty({ example: '53cf9c0b-42a4-482d-88f4-348a5874ea9c' })
  @IsUUID()
  fromAccountId!: string;

  @ApiProperty({ example: 'b7e2a248-28f0-47a6-b58a-f98fe64b8d4c' })
  @IsUUID()
  toAccountId!: string;
}
