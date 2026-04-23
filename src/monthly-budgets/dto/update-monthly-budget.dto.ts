import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsUUID, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateMonthlyBudgetDto {
  @ApiPropertyOptional({ example: 95000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  budgetedCents?: number;

  @ApiPropertyOptional({ example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
