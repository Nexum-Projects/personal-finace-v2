import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class BudgetTemplateItemInputDto {
  @ApiProperty({ example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1' })
  @IsUUID()
  categoryId!: string;

  @ApiProperty({ example: 200000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  budgetedCents!: number;
}

export class SaveBudgetTemplateDto {
  @ApiPropertyOptional({ example: 50000, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  initialSavingCents?: number | null;

  @ApiProperty({ type: () => [BudgetTemplateItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => BudgetTemplateItemInputDto)
  items!: BudgetTemplateItemInputDto[];
}
