import { InterestRatePeriod } from '../common/enums/interest-rate-period.enum';
import { LoanInterestModel } from '../common/enums/loan-interest-model.enum';
import { LoanStatus } from '../common/enums/loan-status.enum';
import {
  addMonths,
  buildSchedule,
  LoanTerms,
  monthlyRate,
  summarizeLoan,
} from './loan-calc';

const base: LoanTerms = {
  principalCents: 100000,
  loanDate: '2026-01-10',
  dueDate: null,
  interestModel: LoanInterestModel.NONE,
  interestRatePercent: null,
  interestRatePeriod: null,
  termMonths: null,
};

const fixed: LoanTerms = {
  ...base,
  principalCents: 1000000,
  interestModel: LoanInterestModel.FIXED_INSTALLMENT,
  interestRatePercent: 2,
  interestRatePeriod: InterestRatePeriod.MONTHLY,
  termMonths: 12,
};

const onBalance: LoanTerms = {
  ...fixed,
  interestModel: LoanInterestModel.ON_BALANCE,
  termMonths: null,
};

describe('loan-calc', () => {
  it('suma meses recortando al último día y sin arrastrar el recorte', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-01-31', 2)).toBe('2026-03-31');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
  });

  it('convierte una tasa anual a mensual', () => {
    expect(
      monthlyRate({
        ...onBalance,
        interestRatePercent: 24,
        interestRatePeriod: InterestRatePeriod.ANNUAL,
      }),
    ).toBeCloseTo(0.02);
    expect(monthlyRate(base)).toBe(0);
  });

  describe('sin interés', () => {
    it('resta los abonos del monto', () => {
      const summary = summarizeLoan(
        base,
        [{ amountCents: 40000, paymentDate: '2026-02-01' }],
        '2026-03-01',
      );
      expect(summary).toMatchObject({
        paidCents: 40000,
        pendingCents: 60000,
        accruedInterestCents: 0,
        totalToPayCents: 100000,
        status: LoanStatus.OPEN,
        nextDueDate: null,
      });
    });

    it('marca vencido si pasó el vencimiento y saldado si no queda nada', () => {
      const due = { ...base, dueDate: '2026-02-01' };
      expect(summarizeLoan(due, [], '2026-02-02').status).toBe(
        LoanStatus.OVERDUE,
      );
      const paid = summarizeLoan(
        due,
        [{ amountCents: 100000, paymentDate: '2026-01-20' }],
        '2026-02-02',
      );
      expect(paid.status).toBe(LoanStatus.PAID);
      expect(paid.nextDueDate).toBeNull();
    });
  });

  describe('cuota fija', () => {
    it('arma la tabla francesa y cuadra el capital en la última cuota', () => {
      const rows = buildSchedule(fixed);
      expect(rows).toHaveLength(12);
      expect(rows[0]).toMatchObject({
        number: 1,
        dueDate: '2026-02-10',
        installmentCents: 94560,
        interestCents: 20000,
        principalCents: 74560,
      });
      expect(rows.reduce((sum, row) => sum + row.principalCents, 0)).toBe(
        1000000,
      );
      expect(rows[11].balanceCents).toBe(0);
    });

    it('usa capital / plazo con tasa 0', () => {
      const rows = buildSchedule({ ...fixed, interestRatePercent: 0 });
      expect(rows[0].installmentCents).toBe(83333);
      expect(rows.reduce((sum, row) => sum + row.principalCents, 0)).toBe(
        1000000,
      );
    });

    it('calcula total, pendiente y próxima cuota', () => {
      const rows = buildSchedule(fixed);
      const total = rows.reduce((sum, row) => sum + row.installmentCents, 0);
      const summary = summarizeLoan(
        fixed,
        [
          { amountCents: 94560, paymentDate: '2026-02-10' },
          { amountCents: 94560, paymentDate: '2026-03-10' },
        ],
        '2026-03-20',
      );
      expect(summary.installmentCents).toBe(94560);
      expect(summary.totalToPayCents).toBe(total);
      expect(summary.pendingCents).toBe(total - 2 * 94560);
      expect(summary.accruedInterestCents).toBe(total - 1000000);
      expect(summary.nextDueDate).toBe('2026-04-10');
      expect(summary.status).toBe(LoanStatus.OPEN);
    });

    it('marca vencido si una cuota pasó sin cubrirse', () => {
      const summary = summarizeLoan(fixed, [], '2026-02-11');
      expect(summary.nextDueDate).toBe('2026-02-10');
      expect(summary.status).toBe(LoanStatus.OVERDUE);
    });
  });

  describe('interés sobre saldo', () => {
    const payment = { amountCents: 100000, paymentDate: '2026-03-15' };

    it('aplica el abono primero al interés y luego al capital', () => {
      const summary = summarizeLoan(onBalance, [payment], '2026-03-15');
      expect(summary.accruedInterestCents).toBe(40000);
      expect(summary.pendingCents).toBe(940000);
      expect(summary.nextDueDate).toBe('2026-04-10');
      expect(summary.totalToPayCents).toBeNull();
    });

    it('devenga sobre el capital pendiente, sin capitalizar', () => {
      const summary = summarizeLoan(onBalance, [payment], '2026-04-10');
      expect(summary.accruedInterestCents).toBe(58800);
      expect(summary.pendingCents).toBe(958800);
      const unpaid = summarizeLoan(onBalance, [], '2026-03-10');
      expect(unpaid.pendingCents).toBe(1040000);
    });

    it('devenga antes del abono cuando caen el mismo día', () => {
      const summary = summarizeLoan(
        onBalance,
        [{ amountCents: 20000, paymentDate: '2026-02-10' }],
        '2026-02-10',
      );
      expect(summary.pendingCents).toBe(1000000);
    });

    it('usa el vencimiento si es anterior al siguiente aniversario', () => {
      const summary = summarizeLoan(
        { ...onBalance, dueDate: '2026-02-01' },
        [],
        '2026-01-20',
      );
      expect(summary.nextDueDate).toBe('2026-02-01');
    });
  });

  it('deja el pendiente negativo cuando se paga de más', () => {
    for (const terms of [base, fixed, onBalance]) {
      const summary = summarizeLoan(
        terms,
        [{ amountCents: 5000000, paymentDate: '2026-01-20' }],
        '2026-01-20',
      );
      expect(summary.pendingCents).toBeLessThan(0);
    }
  });
});
