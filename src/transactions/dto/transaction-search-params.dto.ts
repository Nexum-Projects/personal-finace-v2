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
import { CategoryType } from '../../common/enums/category-type.enum';

export class TransactionSearchParamsDto extends BaseSearchParamsDto {
  @ApiPropertyOptional({ example: 'supermercado' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 'transactionDate' })
  @IsOptional()
  @IsString()
  orderBy?: string;

  @ApiPropertyOptional({ enum: AccountType, example: AccountType.CASH })
  @IsOptional()
  @IsEnum(AccountType)
  accountType?: AccountType;

  @ApiPropertyOptional({ enum: CategoryType, example: CategoryType.EXPENSE })
  @IsOptional()
  @IsEnum(CategoryType)
  categoryType?: CategoryType;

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
  accountId?: string;

  @ApiPropertyOptional({ example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
