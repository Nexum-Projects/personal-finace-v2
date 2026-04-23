import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Currency } from '../../common/enums/currency.enum';
import { PreferredLanguage } from '../../common/enums/preferred-language.enum';
import { UserTimeZone } from '../../common/enums/user-time-zone.enum';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'danieldev' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  username?: string;

  @ApiPropertyOptional({ enum: Currency, example: Currency.USD })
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
    example: PreferredLanguage.EN,
  })
  @IsOptional()
  @IsEnum(PreferredLanguage)
  preferredLanguage?: PreferredLanguage;
}
