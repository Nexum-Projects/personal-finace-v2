import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '../../common/enums/account-type.enum';

export class AccountBalanceBreakdownDto {
  @ApiProperty({ example: '53cf9c0b-42a4-482d-88f4-348a5874ea9c' })
  accountId!: string;
  @ApiProperty({ example: 'Cuenta principal' })
  accountName!: string;
  @ApiProperty({ enum: AccountType, example: AccountType.CASH })
  accountType!: string;
  @ApiProperty({ example: 175000 })
  balanceCents!: number;
  @ApiProperty({ example: 62.5 })
  percentage!: number;
}
