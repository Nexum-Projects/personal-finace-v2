import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BaseSearchParamsDto } from '../../common/dto/base-search-params.dto';
import { CategoryType } from '../../common/enums/category-type.enum';

export class CategorySearchParamsDto extends BaseSearchParamsDto {
  @ApiPropertyOptional({ example: 'super' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 'name' })
  @IsOptional()
  @IsString()
  orderBy?: string;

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
}
