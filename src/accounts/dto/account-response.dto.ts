import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '../../common/enums/account-type.enum';
import { AccountEntity } from '../../database/entities';

export class AccountResponseDto {
  @ApiProperty({ example: '53cf9c0b-42a4-482d-88f4-348a5874ea9c' })
  id!: string;
  @ApiProperty({ example: 'Cuenta principal' })
  name!: string;
  @ApiProperty({ enum: AccountType, example: AccountType.CASH })
  accountType!: AccountType;
  @ApiProperty({ example: 150000 })
  initialBalanceCents!: number;
  @ApiProperty({ example: 175000 })
  currentBalanceCents!: number;
  @ApiProperty({ example: 1200000, nullable: true, type: Number })
  creditLimitCents!: number | null;
  @ApiProperty({ example: 25, nullable: true, type: Number })
  statementDay!: number | null;
  @ApiProperty({ example: 1, nullable: true, type: Number })
  paymentDueDay!: number | null;
  @ApiProperty({ example: '2026-04-01T10:00:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-04-23T11:30:00.000Z' })
  updatedAt!: Date;
  @ApiProperty({ example: true })
  isActive!: boolean;

  static fromEntity(account: AccountEntity): AccountResponseDto {
    return {
      id: account.id,
      name: account.name,
      accountType: account.accountType,
      initialBalanceCents: Number(account.initialBalanceCents),
      currentBalanceCents: Number(account.currentBalanceCents),
      creditLimitCents:
        account.creditLimitCents === null
          ? null
          : Number(account.creditLimitCents),
      statementDay: account.statementDay,
      paymentDueDay: account.paymentDueDay,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
      isActive: account.isActive,
    };
  }
}
