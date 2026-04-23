import { ApiProperty } from '@nestjs/swagger';
import { TransferEntity } from '../../database/entities';
import { AccountSummaryDto } from '../../transactions/dto/account-summary.dto';

export class TransferResponseDto {
  @ApiProperty({ example: '2f7a4bb5-f445-4b46-a687-829f25379f55' })
  id!: string;
  @ApiProperty({ example: 50000 })
  amountCents!: number;
  @ApiProperty({ example: 'Transferencia a cuenta de ahorros' })
  description!: string;
  @ApiProperty({ example: '2026-04-23' })
  transferDate!: string;
  @ApiProperty({ example: '2026-04-23T12:15:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-04-23T12:15:00.000Z' })
  updatedAt!: Date;
  @ApiProperty({ example: true })
  isActive!: boolean;
  @ApiProperty({ type: () => AccountSummaryDto })
  fromAccount!: AccountSummaryDto;
  @ApiProperty({ type: () => AccountSummaryDto })
  toAccount!: AccountSummaryDto;

  static fromEntity(transfer: TransferEntity): TransferResponseDto {
    return {
      id: transfer.id,
      amountCents: Number(transfer.amountCents),
      description: transfer.description,
      transferDate: transfer.transferDate,
      createdAt: transfer.createdAt,
      updatedAt: transfer.updatedAt,
      isActive: transfer.isActive,
      fromAccount: AccountSummaryDto.fromEntity(transfer.fromAccount),
      toAccount: AccountSummaryDto.fromEntity(transfer.toAccount),
    };
  }
}
