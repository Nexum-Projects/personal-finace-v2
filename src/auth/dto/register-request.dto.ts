import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Currency } from '../../common/enums/currency.enum';
import { PreferredLanguage } from '../../common/enums/preferred-language.enum';
import { UserTimeZone } from '../../common/enums/user-time-zone.enum';

export class RegisterRequestDto {
  @ApiProperty({
    description: 'Token del enlace de invitacion.',
    example: 'k3Jx...',
  })
  @IsString()
  @IsNotEmpty()
  invitationToken!: string;

  @ApiProperty({ example: 'daniel123' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(100)
  username!: string;

  @ApiProperty({
    example: 'daniel@example.com',
    description: 'Debe ser el correo de la invitacion.',
  })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'supersecret123' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password!: string;

  @ApiPropertyOptional({ enum: Currency, example: Currency.GTQ })
  @IsOptional()
  @IsEnum(Currency)
  preferredCurrency?: Currency;

  @ApiPropertyOptional({
    enum: UserTimeZone,
    example: UserTimeZone.AMERICA_GUATEMALA,
  })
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
