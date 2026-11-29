import { AccountType } from '../common/enums/account-type.enum';
import { UserTimeZone } from '../common/enums/user-time-zone.enum';
import {
  ianaTimeZone,
  lastStatementDate,
  nextPaymentDate,
  spendableCents,
  summarizeCreditCard,
  todayIn,
} from './credit-card.util';

const card = {
  accountType: AccountType.CREDIT_CARD,
  currentBalanceCents: '-265000',
  creditLimitCents: '1200000',
  statementDay: 25,
  paymentDueDay: 1,
};

describe('credit-card.util', () => {
  it('suma el límite al saldo gastable solo en tarjetas', () => {
    expect(spendableCents(card)).toBe(935000);
    expect(spendableCents({ ...card, creditLimitCents: null })).toBe(-265000);
    expect(
      spendableCents({
        ...card,
        accountType: AccountType.BANK,
        currentBalanceCents: '5000',
      }),
    ).toBe(5000);
  });

  it('convierte la zona horaria del usuario y calcula hoy en ella', () => {
    expect(ianaTimeZone(UserTimeZone.AMERICA_LOS_ANGELES)).toBe(
      'America/Los_Angeles',
    );
    // 03:00 UTC del 1 dic es todavía 30 nov en Guatemala (UTC−6).
    expect(
      todayIn(UserTimeZone.AMERICA_GUATEMALA, new Date('2026-12-01T03:00:00Z')),
    ).toBe('2026-11-30');
  });

  it.each([
    [25, '2026-11-29', '2026-11-25'],
    [25, '2026-11-25', '2026-11-25'],
    [25, '2026-11-10', '2026-10-25'],
    [31, '2026-11-30', '2026-11-30'],
    [31, '2026-03-15', '2026-02-28'],
    [15, '2026-01-05', '2025-12-15'],
  ])('último corte del día %i visto el %s es %s', (day, today, expected) => {
    expect(lastStatementDate(day, today)).toBe(expected);
  });

  it.each([
    [1, '2026-11-29', '2026-12-01'],
    [29, '2026-11-29', '2026-11-29'],
    [31, '2026-02-10', '2026-02-28'],
    [5, '2026-12-20', '2027-01-05'],
  ])('próximo pago del día %i visto el %s es %s', (day, today, expected) => {
    expect(nextPaymentDate(day, today)).toBe(expected);
  });

  it('calcula deuda, disponible, uso, consumos desde el corte y pago al corte', () => {
    const summary = summarizeCreditCard(
      card,
      {
        expensesCents: 124000,
        incomesCents: 0,
        transfersInCents: 0,
        transfersOutCents: 0,
      },
      '2026-11-29',
    );
    expect(summary).toEqual({
      balanceCents: -265000,
      debtCents: 265000,
      creditLimitCents: 1200000,
      availableCents: 935000,
      usagePercent: 22.08,
      lastStatementDate: '2026-11-25',
      spentSinceStatementCents: 124000,
      statementBalanceCents: 141000,
      paymentDueCents: 141000,
      nextPaymentDate: '2026-12-01',
      daysUntilPayment: 2,
    });
  });

  it('descuenta del pago al corte lo ya pagado después del corte', () => {
    const summary = summarizeCreditCard(
      { ...card, currentBalanceCents: '-215000' },
      {
        expensesCents: 124000,
        incomesCents: 0,
        transfersInCents: 50000,
        transfersOutCents: 0,
      },
      '2026-11-29',
    );
    expect(summary.statementBalanceCents).toBe(141000);
    expect(summary.paymentDueCents).toBe(91000);
  });

  it('sin límite ni días de corte y pago deja los cálculos en null', () => {
    const summary = summarizeCreditCard(
      {
        ...card,
        creditLimitCents: null,
        statementDay: null,
        paymentDueDay: null,
      },
      null,
      '2026-11-29',
    );
    expect(summary).toMatchObject({
      debtCents: 265000,
      availableCents: null,
      usagePercent: null,
      lastStatementDate: null,
      paymentDueCents: null,
      nextPaymentDate: null,
    });
  });
});
