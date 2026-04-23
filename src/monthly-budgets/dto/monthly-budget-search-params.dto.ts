import { IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BaseSearchParamsDto } from '../../common/dto/base-search-params.dto';

export class MonthlyBudgetSearchParamsDto extends BaseSearchParamsDto {
  @ApiPropertyOptional({ example: 'cc72e559-5f98-40f1-9052-1d069e5fbfe1' })
  @IsOptional()
  @IsUUID()
  monthlyPeriodId?: string;

  @ApiPropertyOptional({ example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ example: 'budgetedCents' })
  @IsOptional()
  @IsString()
  orderBy?: string;
}
