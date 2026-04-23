import { ApiProperty } from '@nestjs/swagger';
import { TransactionEntity } from '../../database/entities';
import { AccountSummaryDto } from './account-summary.dto';
import { CategorySummaryDto } from './category-summary.dto';

export class TransactionResponseDto {
  @ApiProperty({ example: '43b5f2c7-f76d-4a75-b6d3-f74a2eb4f8da' })
  id!: string;
  @ApiProperty({ example: 2599 })
  amountCents!: number;
  @ApiProperty({ example: 'Compra de supermercado' })
  description!: string;
  @ApiProperty({ example: '2026-04-23' })
  transactionDate!: string;
  @ApiProperty({ example: '2026-04-23T12:00:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-04-23T12:00:00.000Z' })
  updatedAt!: Date;
  @ApiProperty({ type: () => AccountSummaryDto })
  account!: AccountSummaryDto;
  @ApiProperty({ type: () => CategorySummaryDto })
  category!: CategorySummaryDto;

  static fromEntity(transaction: TransactionEntity): TransactionResponseDto {
    return {
      id: transaction.id,
      amountCents: Number(transaction.amountCents),
      description: transaction.description,
      transactionDate: transaction.transactionDate,
      createdAt: transaction.createdAt,
      updatedAt: transaction.updatedAt,
      account: AccountSummaryDto.fromEntity(transaction.account),
      category: CategorySummaryDto.fromEntity(transaction.category),
    };
  }
}
