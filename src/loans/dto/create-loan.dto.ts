import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InterestRatePeriod } from '../../common/enums/interest-rate-period.enum';
import { LoanDirection } from '../../common/enums/loan-direction.enum';
import { LoanInterestModel } from '../../common/enums/loan-interest-model.enum';

export class CreateLoanDto {
  @ApiProperty({ example: 'Ana López' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  personName!: string;

  @ApiProperty({ enum: LoanDirection, example: LoanDirection.LENT })
  @IsEnum(LoanDirection)
  direction!: LoanDirection;

  @ApiProperty({ example: 100000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  principalCents!: number;

  @ApiProperty({ example: '2026-11-29' })
  @IsDateString()
  loanDate!: string;

  @ApiPropertyOptional({ example: '2027-02-28' })
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  @ApiPropertyOptional({ example: 'Para la reparación del carro' })
  @IsOptional()
  @IsString()
  note?: string | null;

  @ApiPropertyOptional({ example: '53cf9c0b-42a4-482d-88f4-348a5874ea9c' })
  @IsOptional()
  @IsUUID()
  accountId?: string | null;

  @ApiPropertyOptional({
    enum: LoanInterestModel,
    default: LoanInterestModel.NONE,
  })
  @IsOptional()
  @IsEnum(LoanInterestModel)
  interestModel?: LoanInterestModel;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  interestRatePercent?: number | null;

  @ApiPropertyOptional({ enum: InterestRatePeriod })
  @IsOptional()
  @IsEnum(InterestRatePeriod)
  interestRatePeriod?: InterestRatePeriod | null;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(600)
  termMonths?: number | null;
}
