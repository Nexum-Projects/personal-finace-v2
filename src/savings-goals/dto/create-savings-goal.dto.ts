import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSavingsGoalDto {
  @ApiProperty({ example: 'Carro' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ example: 5000000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  targetAmountCents!: number;

  @ApiPropertyOptional({ example: '2028-01-31' })
  @IsOptional()
  @IsDateString()
  targetDate?: string | null;

  @ApiPropertyOptional({
    example: 1,
    description: 'Orden de reparto (menor = primero). Por defecto, al final.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  priority?: number;

  @ApiProperty({ example: ['53cf9c0b-42a4-482d-88f4-348a5874ea9c'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  accountIds!: string[];
}
