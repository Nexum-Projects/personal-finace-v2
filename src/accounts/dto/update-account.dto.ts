import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { AccountType } from '../../common/enums/account-type.enum';

export class UpdateAccountDto {
  @ApiPropertyOptional({ example: 'Cuenta ahorro' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ enum: AccountType, example: AccountType.BANK })
  @IsOptional()
  @IsEnum(AccountType)
  accountType?: AccountType;
}
