import { Currency } from '../enums/currency.enum';
import { PreferredLanguage } from '../enums/preferred-language.enum';
import { Role } from '../enums/role.enum';
import { UserTimeZone } from '../enums/user-time-zone.enum';

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  role: Role;
  isActive: boolean;
  preferredCurrency: Currency;
  timeZone: UserTimeZone;
  preferredLanguage: PreferredLanguage;
}
