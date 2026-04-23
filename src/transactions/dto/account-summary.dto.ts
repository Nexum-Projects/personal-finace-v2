import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '../../common/enums/account-type.enum';
import { AccountEntity } from '../../database/entities';

export class AccountSummaryDto {
  @ApiProperty({ example: '53cf9c0b-42a4-482d-88f4-348a5874ea9c' })
  id!: string;
  @ApiProperty({ example: 'Cuenta principal' })
  name!: string;
  @ApiProperty({ enum: AccountType, example: AccountType.CASH })
  accountType!: AccountType;
  @ApiProperty({ example: 175000 })
  currentBalanceCents!: number;
  @ApiProperty({ example: '2026-04-01T10:00:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-04-23T10:00:00.000Z' })
  updatedAt!: Date;

  static fromEntity(account: AccountEntity): AccountSummaryDto {
    return {
      id: account.id,
      name: account.name,
      accountType: account.accountType,
      currentBalanceCents: Number(account.currentBalanceCents),
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }
}
