import { SavingsGoalStatus } from '../common/enums/savings-goal-status.enum';

export type GoalInput = {
  id: string;
  targetAmountCents: number;
  targetDate: string | null;
  priority: number;
  createdAt: Date;
  status: SavingsGoalStatus;
  accountIds: string[];
};

export type AccountBalance = { id: string; balanceCents: number };

export type GoalProgress = {
  allocatedCents: number;
  progressPercent: number;
  reachable: boolean;
  projectedMonths: number | null;
  projectedDate: string | null;
  monthsAheadOrBehind: number | null;
};

/** `YYYY-MM` desplazado `months` meses. */
function shiftMonth(yearMonth: string, months: number): string {
  const [year, month] = yearMonth.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, 1));
  return date.toISOString().slice(0, 7);
}

function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

/** Últimos `months` meses cerrados antes del mes de `today`, como fechas inclusivas. */
export function closedMonthsWindow(today: string, months = 6) {
  const current = today.slice(0, 7);
  const end = new Date(Date.UTC(...ymParts(current), 0));
  return {
    startDate: `${shiftMonth(current, -months)}-01`,
    endDate: end.toISOString().slice(0, 10),
  };
}

function ymParts(yearMonth: string): [number, number] {
  const [year, month] = yearMonth.split('-').map(Number);
  return [year, month - 1];
}

/** Promedio del neto de los meses con movimientos; 0 si no hay ninguno. */
export function averageMonthlyNet(monthlyNets: number[]): number {
  if (monthlyNets.length === 0) return 0;
  return Math.round(
    monthlyNets.reduce((sum, net) => sum + net, 0) / monthlyNets.length,
  );
}

const byPriority = (a: GoalInput, b: GoalInput) =>
  a.priority - b.priority || a.createdAt.getTime() - b.createdAt.getTime();

/**
 * Reparte el saldo de las cuentas entre las metas activas por prioridad: cada meta
 * toma de sus cuentas hasta su objetivo y el resto queda para la siguiente.
 * La proyección también es por prioridad: el ahorro mensual cubre primero lo que
 * les falta a las metas anteriores.
 */
export function computeGoalsProgress(
  goals: GoalInput[],
  accounts: AccountBalance[],
  monthlyRateCents: number,
  today: string,
): Map<string, GoalProgress> {
  const available = new Map(
    accounts.map((a) => [a.id, Math.max(0, a.balanceCents)]),
  );
  const result = new Map<string, GoalProgress>();
  const currentMonth = today.slice(0, 7);
  let remainingBefore = 0;

  for (const goal of [...goals].sort(byPriority)) {
    const target = goal.targetAmountCents;
    if (goal.status !== SavingsGoalStatus.ACTIVE) {
      const achieved = goal.status === SavingsGoalStatus.ACHIEVED;
      result.set(goal.id, {
        allocatedCents: achieved ? target : 0,
        progressPercent: achieved ? 100 : 0,
        reachable: achieved,
        projectedMonths: null,
        projectedDate: null,
        monthsAheadOrBehind: null,
      });
      continue;
    }

    let need = target;
    for (const accountId of goal.accountIds) {
      const take = Math.min(need, available.get(accountId) ?? 0);
      available.set(accountId, (available.get(accountId) ?? 0) - take);
      need -= take;
    }
    const allocated = target - need;
    remainingBefore += need;

    let projectedMonths: number | null = null;
    if (need === 0) projectedMonths = 0;
    else if (monthlyRateCents > 0) {
      projectedMonths = Math.ceil(remainingBefore / monthlyRateCents);
    }
    const projectedDate =
      projectedMonths === null
        ? null
        : shiftMonth(currentMonth, projectedMonths);

    result.set(goal.id, {
      allocatedCents: allocated,
      progressPercent: Math.min(
        100,
        Number(((allocated / target) * 100).toFixed(2)),
      ),
      reachable: need === 0,
      projectedMonths,
      projectedDate,
      monthsAheadOrBehind:
        projectedDate && goal.targetDate
          ? monthsBetween(projectedDate, goal.targetDate.slice(0, 7))
          : null,
    });
  }
  return result;
}
