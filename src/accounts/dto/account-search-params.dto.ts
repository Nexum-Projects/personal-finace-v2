import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BaseSearchParamsDto } from '../../common/dto/base-search-params.dto';
import { AccountType } from '../../common/enums/account-type.enum';

export class AccountSearchParamsDto extends BaseSearchParamsDto {
  @ApiPropertyOptional({ example: 'principal' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 'currentBalanceCents' })
  @IsOptional()
  @IsString()
  orderBy?: string;

  @ApiPropertyOptional({ enum: AccountType, example: AccountType.CASH })
  @IsOptional()
  @IsEnum(AccountType)
  accountType?: AccountType;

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
