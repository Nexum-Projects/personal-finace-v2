import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BaseSearchParamsDto } from '../../common/dto/base-search-params.dto';
import { AccountType } from '../../common/enums/account-type.enum';

export class TransferSearchParamsDto extends BaseSearchParamsDto {
  @ApiPropertyOptional({ example: 'ahorros' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 'transferDate' })
  @IsOptional()
  @IsString()
  orderBy?: string;

  @ApiPropertyOptional({ enum: AccountType, example: AccountType.BANK })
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

  @ApiPropertyOptional({ example: '53cf9c0b-42a4-482d-88f4-348a5874ea9c' })
  @IsOptional()
  @IsUUID()
  fromAccountId?: string;

  @ApiPropertyOptional({ example: 'b7e2a248-28f0-47a6-b58a-f98fe64b8d4c' })
  @IsOptional()
  @IsUUID()
  toAccountId?: string;
}
