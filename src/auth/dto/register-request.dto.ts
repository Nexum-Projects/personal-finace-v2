import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Currency } from '../../common/enums/currency.enum';
import { PreferredLanguage } from '../../common/enums/preferred-language.enum';
import { Role } from '../../common/enums/role.enum';
import { UserTimeZone } from '../../common/enums/user-time-zone.enum';

export class RegisterRequestDto {
  @ApiProperty({ example: 'daniel123' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(100)
  username!: string;

  @ApiProperty({ example: 'daniel@example.com' })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'supersecret123' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password!: string;

  @ApiPropertyOptional({ enum: Role, example: Role.USER })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ enum: Currency, example: Currency.GTQ })
  @IsOptional()
  @IsEnum(Currency)
  preferredCurrency?: Currency;

  @ApiPropertyOptional({ enum: UserTimeZone, example: UserTimeZone.AMERICA_GUATEMALA })
  @IsOptional()
  @IsEnum(UserTimeZone)
  timeZone?: UserTimeZone;

  @ApiPropertyOptional({
    enum: PreferredLanguage,
    example: PreferredLanguage.ES,
  })
  @IsOptional()
  @IsEnum(PreferredLanguage)
  preferredLanguage?: PreferredLanguage;
}
