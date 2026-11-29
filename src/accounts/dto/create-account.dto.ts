import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '../../common/enums/account-type.enum';
import { CreditCardFieldsDto } from './credit-card-fields.dto';

export class CreateAccountDto extends CreditCardFieldsDto {
  @ApiProperty({ example: 'Cuenta principal' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ enum: AccountType, example: AccountType.CASH })
  @IsEnum(AccountType)
  accountType!: AccountType;

  @ApiProperty({ example: 150000 })
  @Type(() => Number)
  @IsNumber()
  initialBalanceCents!: number;
}
