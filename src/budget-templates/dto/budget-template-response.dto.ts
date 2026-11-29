import { ApiProperty } from '@nestjs/swagger';
import {
  BudgetTemplateEntity,
  BudgetTemplateItemEntity,
} from '../../database/entities';
import { CategorySummaryDto } from '../../transactions/dto/category-summary.dto';

export class BudgetTemplateItemResponseDto {
  @ApiProperty({ example: '2f7a4bb5-f445-4b46-a687-829f25379f55' })
  id!: string;
  @ApiProperty({ example: 200000 })
  budgetedCents!: number;
  @ApiProperty({
    type: () => CategorySummaryDto,
    description:
      'Si la categoría está inactiva o no es de gasto, la línea se omite al crear el periodo.',
  })
  category!: CategorySummaryDto;

  static fromEntity(
    item: BudgetTemplateItemEntity,
  ): BudgetTemplateItemResponseDto {
    return {
      id: item.id,
      budgetedCents: Number(item.budgetedCents),
      category: CategorySummaryDto.fromEntity(item.category),
    };
  }
}

export class BudgetTemplateResponseDto {
  @ApiProperty({ example: '2f7a4bb5-f445-4b46-a687-829f25379f55' })
  id!: string;
  @ApiProperty({ example: 50000, nullable: true })
  initialSavingCents!: number | null;
  @ApiProperty({ type: () => [BudgetTemplateItemResponseDto] })
  items!: BudgetTemplateItemResponseDto[];
  @ApiProperty({ example: '2026-11-29T09:00:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-11-29T09:00:00.000Z' })
  updatedAt!: Date;

  static fromEntity(template: BudgetTemplateEntity): BudgetTemplateResponseDto {
    return {
      id: template.id,
      initialSavingCents:
        template.initialSavingCents === null
          ? null
          : Number(template.initialSavingCents),
      items: [...template.items]
        .sort((a, b) => a.category.name.localeCompare(b.category.name))
        .map((item) => BudgetTemplateItemResponseDto.fromEntity(item)),
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    };
  }
}
