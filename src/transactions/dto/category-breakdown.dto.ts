import { ApiProperty } from '@nestjs/swagger';

export class CategoryBreakdownDto {
  @ApiProperty({ example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1' })
  categoryId!: string;
  @ApiProperty({ example: 'Supermercado' })
  categoryName!: string;
  @ApiProperty({ example: 87500 })
  totalAmountCents!: number;
  @ApiProperty({ example: 42.18 })
  percentage!: number;
  @ApiProperty({ example: 12 })
  transactionCount!: number;
}
