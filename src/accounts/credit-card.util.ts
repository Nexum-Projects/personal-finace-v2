import { AccountType } from '../common/enums/account-type.enum';
import { UserTimeZone } from '../common/enums/user-time-zone.enum';

type BalanceAccount = {
  accountType: AccountType;
  currentBalanceCents: string;
  creditLimitCents: string | null;
};

export type CardMovements = {
  expensesCents: number;
  incomesCents: number;
  transfersInCents: number;
  transfersOutCents: number;
};

const DAY_MS = 86_400_000;

/** Saldo que se puede gastar: en tarjetas de crédito incluye el límite. */
export function spendableCents(account: BalanceAccount): number {
  const limit =
    account.accountType === AccountType.CREDIT_CARD
      ? Number(account.creditLimitCents ?? 0)
      : 0;
  return Number(account.currentBalanceCents) + limit;
}

/** `AMERICA_LOS_ANGELES` → `America/Los_Angeles`. */
export function ianaTimeZone(timeZone: UserTimeZone): string {
  const [region, ...city] = timeZone.split('_');
  const cap = (word: string) => word[0] + word.slice(1).toLowerCase();
  return `${cap(region)}/${city.map(cap).join('_')}`;
}

export function todayIn(timeZone: UserTimeZone, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ianaTimeZone(timeZone),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Día `day` del mes (`month0` puede salirse de 0–11), recortado al último día del mes. */
export function dayOfMonth(year: number, month0: number, day: number): string {
  const lastDay = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month0, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export function yearMonth(isoDate: string): [number, number] {
  return [Number(isoDate.slice(0, 4)), Number(isoDate.slice(5, 7)) - 1];
}

/** Último corte en o antes de `today`. */
export function lastStatementDate(statementDay: number, today: string): string {
  const [year, month0] = yearMonth(today);
  const thisMonth = dayOfMonth(year, month0, statementDay);
  return thisMonth <= today
    ? thisMonth
    : dayOfMonth(year, month0 - 1, statementDay);
}

/** Próxima fecha de pago en o después de `today`. */
export function nextPaymentDate(paymentDueDay: number, today: string): string {
  const [year, month0] = yearMonth(today);
  const thisMonth = dayOfMonth(year, month0, paymentDueDay);
  return thisMonth >= today
    ? thisMonth
    : dayOfMonth(year, month0 + 1, paymentDueDay);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/**
 * Cálculos de una tarjeta. La deuda es el saldo negativo.
 * `sinceStatement` son los movimientos con fecha posterior al último corte.
 */
export function summarizeCreditCard(
  account: BalanceAccount & {
    statementDay: number | null;
    paymentDueDay: number | null;
  },
  sinceStatement: CardMovements | null,
  today: string,
) {
  const balanceCents = Number(account.currentBalanceCents);
  const debtCents = Math.max(0, -balanceCents);
  const limitCents =
    account.creditLimitCents === null ? null : Number(account.creditLimitCents);

  let statementBalanceCents: number | null = null;
  let paymentDueCents: number | null = null;
  if (sinceStatement) {
    const net =
      sinceStatement.incomesCents -
      sinceStatement.expensesCents +
      sinceStatement.transfersInCents -
      sinceStatement.transfersOutCents;
    statementBalanceCents = Math.max(0, -(balanceCents - net));
    paymentDueCents = Math.max(
      0,
      statementBalanceCents - sinceStatement.transfersInCents,
    );
  }

  const paymentDate =
    account.paymentDueDay === null
      ? null
      : nextPaymentDate(account.paymentDueDay, today);

  return {
    balanceCents,
    debtCents,
    creditLimitCents: limitCents,
    availableCents:
      limitCents === null ? null : Math.max(0, limitCents - debtCents),
    usagePercent: limitCents
      ? Number(((debtCents / limitCents) * 100).toFixed(2))
      : null,
    lastStatementDate:
      account.statementDay === null
        ? null
        : lastStatementDate(account.statementDay, today),
    spentSinceStatementCents: sinceStatement?.expensesCents ?? null,
    statementBalanceCents,
    paymentDueCents,
    nextPaymentDate: paymentDate,
    daysUntilPayment: paymentDate ? daysBetween(today, paymentDate) : null,
  };
}
