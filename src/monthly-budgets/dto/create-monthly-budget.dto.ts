import { Type } from 'class-transformer';
import { IsNumber, IsUUID, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateMonthlyBudgetDto {
  @ApiProperty({ example: 80000 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  budgetedCents!: number;

  @ApiProperty({ example: 'cc72e559-5f98-40f1-9052-1d069e5fbfe1' })
  @IsUUID()
  monthlyPeriodId!: string;

  @ApiProperty({ example: '843e03d2-58de-41f3-8a13-34da3dd0f3a1' })
  @IsUUID()
  categoryId!: string;
}
