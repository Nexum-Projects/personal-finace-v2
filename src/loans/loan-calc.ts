import { dayOfMonth, yearMonth } from '../accounts/credit-card.util';
import { InterestRatePeriod } from '../common/enums/interest-rate-period.enum';
import { LoanInterestModel } from '../common/enums/loan-interest-model.enum';
import { LoanStatus } from '../common/enums/loan-status.enum';

export type LoanTerms = {
  principalCents: number;
  loanDate: string;
  dueDate: string | null;
  interestModel: LoanInterestModel;
  interestRatePercent: number | null;
  interestRatePeriod: InterestRatePeriod | null;
  termMonths: number | null;
};

export type LoanPaymentInput = { amountCents: number; paymentDate: string };

export type ScheduleRow = {
  number: number;
  dueDate: string;
  installmentCents: number;
  interestCents: number;
  principalCents: number;
  balanceCents: number;
};

export type LoanSummary = {
  paidCents: number;
  pendingCents: number;
  accruedInterestCents: number;
  installmentCents: number | null;
  totalToPayCents: number | null;
  status: LoanStatus;
  nextDueDate: string | null;
};

/** Mismo día `months` meses después; si no existe, el último día de ese mes. */
export function addMonths(isoDate: string, months: number): string {
  const [year, month0] = yearMonth(isoDate);
  return dayOfMonth(year, month0 + months, Number(isoDate.slice(8, 10)));
}

export function monthlyRate(terms: LoanTerms): number {
  if (terms.interestModel === LoanInterestModel.NONE) return 0;
  const rate = (terms.interestRatePercent ?? 0) / 100;
  return terms.interestRatePeriod === InterestRatePeriod.ANNUAL
    ? rate / 12
    : rate;
}

/** Tabla de cuota fija (sistema francés); la última cuota absorbe el redondeo. */
export function buildSchedule(terms: LoanTerms): ScheduleRow[] {
  if (terms.interestModel !== LoanInterestModel.FIXED_INSTALLMENT) return [];
  const n = terms.termMonths ?? 0;
  const r = monthlyRate(terms);
  const principal = terms.principalCents;
  const installment = Math.round(
    r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n)),
  );

  const rows: ScheduleRow[] = [];
  let balance = principal;
  for (let k = 1; k <= n; k++) {
    const interestCents = Math.round(balance * r);
    const principalCents = k === n ? balance : installment - interestCents;
    balance -= principalCents;
    rows.push({
      number: k,
      dueDate: addMonths(terms.loanDate, k),
      installmentCents: principalCents + interestCents,
      interestCents,
      principalCents,
      balanceCents: balance,
    });
  }
  return rows;
}

type ModelSummary = Omit<LoanSummary, 'paidCents' | 'status'>;

function summarizeFixed(terms: LoanTerms, paid: number): ModelSummary {
  const rows = buildSchedule(terms);
  const total = rows.reduce((sum, row) => sum + row.installmentCents, 0);
  // ponytail: los pagos adelantados no recalculan el interés; recalcular la tabla si se pide.
  let covered = 0;
  const next = rows.find((row) => (covered += row.installmentCents) > paid);
  return {
    pendingCents: total - paid,
    accruedInterestCents: total - terms.principalCents,
    installmentCents: rows[0]?.installmentCents ?? null,
    totalToPayCents: total,
    nextDueDate: next?.dueDate ?? null,
  };
}

/** Interés mensual sobre el capital pendiente; el abono cubre primero el interés. */
function summarizeOnBalance(
  terms: LoanTerms,
  payments: LoanPaymentInput[],
  today: string,
): ModelSummary {
  const r = monthlyRate(terms);
  let capital = terms.principalCents;
  let unpaid = 0;
  let accrued = 0;
  let k = 1;
  const accrueUntil = (date: string) => {
    while (addMonths(terms.loanDate, k) <= date) {
      const interest = capital > 0 ? Math.round(capital * r) : 0;
      unpaid += interest;
      accrued += interest;
      k++;
    }
  };

  const sorted = [...payments].sort((a, b) =>
    a.paymentDate.localeCompare(b.paymentDate),
  );
  for (const payment of sorted) {
    accrueUntil(payment.paymentDate);
    const toInterest = Math.min(payment.amountCents, unpaid);
    unpaid -= toInterest;
    capital -= payment.amountCents - toInterest;
  }
  const lastPayment = sorted[sorted.length - 1]?.paymentDate ?? today;
  accrueUntil(lastPayment > today ? lastPayment : today);

  const anniversary = addMonths(terms.loanDate, k);
  return {
    pendingCents: capital + unpaid,
    accruedInterestCents: accrued,
    installmentCents: null,
    totalToPayCents: null,
    nextDueDate:
      terms.dueDate && terms.dueDate < anniversary
        ? terms.dueDate
        : anniversary,
  };
}

export function summarizeLoan(
  terms: LoanTerms,
  payments: LoanPaymentInput[],
  today: string,
): LoanSummary {
  const paidCents = payments.reduce((sum, p) => sum + p.amountCents, 0);

  let partial: ModelSummary;
  if (terms.interestModel === LoanInterestModel.FIXED_INSTALLMENT) {
    partial = summarizeFixed(terms, paidCents);
  } else if (terms.interestModel === LoanInterestModel.ON_BALANCE) {
    partial = summarizeOnBalance(terms, payments, today);
  } else {
    partial = {
      pendingCents: terms.principalCents - paidCents,
      accruedInterestCents: 0,
      installmentCents: null,
      totalToPayCents: terms.principalCents,
      nextDueDate: terms.dueDate,
    };
  }

  if (partial.pendingCents <= 0) {
    return {
      ...partial,
      paidCents,
      status: LoanStatus.PAID,
      nextDueDate: null,
    };
  }
  const overdue =
    (partial.nextDueDate !== null && partial.nextDueDate < today) ||
    (terms.dueDate !== null && terms.dueDate < today);
  return {
    ...partial,
    paidCents,
    status: overdue ? LoanStatus.OVERDUE : LoanStatus.OPEN,
  };
}
