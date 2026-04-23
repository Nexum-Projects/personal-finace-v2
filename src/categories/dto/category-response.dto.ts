import { ApiProperty } from '@nestjs/swagger';
import { CategoryType } from '../../common/enums/category-type.enum';
import { CategoryEntity } from '../../database/entities';

export class CategoryResponseDto {
  @ApiProperty({ example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1' })
  id!: string;
  @ApiProperty({ example: 'Supermercado' })
  name!: string;
  @ApiProperty({ enum: CategoryType, example: CategoryType.EXPENSE })
  categoryType!: CategoryType;
  @ApiProperty({ example: '2026-04-01T09:00:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-04-20T09:00:00.000Z' })
  updatedAt!: Date;
  @ApiProperty({ example: true })
  isActive!: boolean;

  static fromEntity(category: CategoryEntity): CategoryResponseDto {
    return {
      id: category.id,
      name: category.name,
      categoryType: category.categoryType,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
      isActive: category.isActive,
    };
  }
}
