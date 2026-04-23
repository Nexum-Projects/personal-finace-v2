import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Currency } from '../../common/enums/currency.enum';
import { PreferredLanguage } from '../../common/enums/preferred-language.enum';
import { Role } from '../../common/enums/role.enum';
import { UserTimeZone } from '../../common/enums/user-time-zone.enum';
import { UserEntity } from '../../database/entities';

export class UserResponseDto {
  @ApiProperty({ example: 'a9cbf2b4-6ef7-4b4d-9c31-a30dd5f7ef1b' })
  id!: string;
  @ApiProperty({ example: 'daniel@example.com' })
  email!: string;
  @ApiProperty({ example: 'daniel123' })
  username!: string;
  @ApiProperty({ enum: Role, example: Role.USER })
  role!: Role;
  @ApiProperty({ enum: Currency, example: Currency.GTQ })
  preferredCurrency!: Currency;
  @ApiProperty({
    enum: UserTimeZone,
    example: UserTimeZone.AMERICA_GUATEMALA,
  })
  timeZone!: UserTimeZone;
  @ApiProperty({ enum: PreferredLanguage, example: PreferredLanguage.ES })
  preferredLanguage!: PreferredLanguage;
  @ApiProperty({ example: true })
  isActive!: boolean;
  @ApiPropertyOptional({
    example: '2026-04-23T10:15:00.000Z',
    nullable: true,
  })
  emailVerifiedAt!: Date | null;
  @ApiProperty({ example: '2026-04-20T08:00:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-04-23T08:30:00.000Z' })
  updatedAt!: Date;

  static fromEntity(user: UserEntity): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      preferredCurrency: user.preferredCurrency,
      timeZone: user.timeZone,
      preferredLanguage: user.preferredLanguage,
      isActive: user.isActive,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
