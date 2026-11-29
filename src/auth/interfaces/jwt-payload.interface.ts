import { JwtPayload } from 'jsonwebtoken';
import { Currency } from '../../common/enums/currency.enum';
import { PreferredLanguage } from '../../common/enums/preferred-language.enum';
import { Role } from '../../common/enums/role.enum';
import { UserTimeZone } from '../../common/enums/user-time-zone.enum';

export interface AppJwtPayload extends JwtPayload {
  exp: number;
  jti: string;
  tokenUse: 'access' | 'refresh';
  username: string;
  email: string;
  role: Role;
  isActive: boolean;
  preferredCurrency: Currency;
  timeZone: UserTimeZone;
  preferredLanguage: PreferredLanguage;
  sub: string;
  pwd?: string;
}
