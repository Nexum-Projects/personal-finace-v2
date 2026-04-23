import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Currency } from '../../common/enums/currency.enum';
import { PreferredLanguage } from '../../common/enums/preferred-language.enum';
import { Role } from '../../common/enums/role.enum';
import { UserTimeZone } from '../../common/enums/user-time-zone.enum';

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email!: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  username!: string;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash!: string;

  @Column({
    type: 'enum',
    enum: Role,
    enumName: 'role_enum',
    default: Role.USER,
  })
  role!: Role;

  @Column({
    name: 'preferred_currency',
    type: 'enum',
    enum: Currency,
    enumName: 'currency_enum',
    default: Currency.GTQ,
  })
  preferredCurrency!: Currency;

  @Column({
    name: 'time_zone',
    type: 'enum',
    enum: UserTimeZone,
    enumName: 'time_zone_enum',
    default: UserTimeZone.AMERICA_GUATEMALA,
  })
  timeZone!: UserTimeZone;

  @Column({
    name: 'preferred_language',
    type: 'enum',
    enum: PreferredLanguage,
    enumName: 'preferred_language_enum',
    default: PreferredLanguage.ES,
  })
  preferredLanguage!: PreferredLanguage;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'NOW()',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
    default: () => 'NOW()',
  })
  updatedAt!: Date;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt!: Date | null;
}
