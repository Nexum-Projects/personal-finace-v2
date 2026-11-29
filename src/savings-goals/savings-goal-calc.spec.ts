import { SavingsGoalStatus } from '../common/enums/savings-goal-status.enum';
import {
  averageMonthlyNet,
  closedMonthsWindow,
  computeGoalsProgress,
  GoalInput,
} from './savings-goal-calc';

const goal = (overrides: Partial<GoalInput>): GoalInput => ({
  id: 'g',
  targetAmountCents: 100000,
  targetDate: null,
  priority: 1,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  status: SavingsGoalStatus.ACTIVE,
  accountIds: ['savings'],
  ...overrides,
});

describe('savings-goal-calc', () => {
  it('toma los 6 meses cerrados anteriores al mes actual', () => {
    expect(closedMonthsWindow('2026-11-29')).toEqual({
      startDate: '2026-05-01',
      endDate: '2026-10-31',
    });
    expect(closedMonthsWindow('2026-01-15')).toEqual({
      startDate: '2025-07-01',
      endDate: '2025-12-31',
    });
  });

  it('promedia solo los meses con movimientos', () => {
    expect(averageMonthlyNet([200000, 300000])).toBe(250000);
    expect(averageMonthlyNet([])).toBe(0);
  });

  it('reparte cuentas compartidas por prioridad sin contar dos veces', () => {
    const progress = computeGoalsProgress(
      [
        goal({ id: 'consola', targetAmountCents: 500000, priority: 2 }),
        goal({ id: 'carro', targetAmountCents: 5000000, priority: 1 }),
      ],
      [{ id: 'savings', balanceCents: 1200000 }],
      250000,
      '2026-11-29',
    );
    expect(progress.get('carro')).toMatchObject({
      allocatedCents: 1200000,
      progressPercent: 24,
      reachable: false,
      projectedMonths: 16,
      projectedDate: '2028-03',
    });
    // La consola espera a que el carro termine: (3,800,000 + 500,000) / 250,000.
    expect(progress.get('consola')).toMatchObject({
      allocatedCents: 0,
      projectedMonths: 18,
      projectedDate: '2028-05',
    });
  });

  it('marca alcanzable cuando lo asignado cubre el objetivo', () => {
    const progress = computeGoalsProgress(
      [goal({ targetDate: '2027-03-31' })],
      [{ id: 'savings', balanceCents: 150000 }],
      0,
      '2026-11-29',
    );
    expect(progress.get('g')).toMatchObject({
      allocatedCents: 100000,
      progressPercent: 100,
      reachable: true,
      projectedMonths: 0,
      projectedDate: '2026-11',
      monthsAheadOrBehind: 4,
    });
  });

  it('no proyecta con ritmo cero o negativo e ignora saldos negativos', () => {
    const progress = computeGoalsProgress(
      [goal({})],
      [{ id: 'savings', balanceCents: -5000 }],
      -10000,
      '2026-11-29',
    );
    expect(progress.get('g')).toMatchObject({
      allocatedCents: 0,
      projectedMonths: null,
      projectedDate: null,
      monthsAheadOrBehind: null,
    });
  });

  it('calcula el retraso respecto a la fecha deseada', () => {
    const progress = computeGoalsProgress(
      [goal({ targetDate: '2027-01-15' })],
      [],
      25000,
      '2026-11-29',
    );
    expect(progress.get('g')).toMatchObject({
      projectedDate: '2027-03',
      monthsAheadOrBehind: -2,
    });
  });

  it('las metas cumplidas o canceladas no toman dinero del reparto', () => {
    const progress = computeGoalsProgress(
      [
        goal({ id: 'hecha', priority: 1, status: SavingsGoalStatus.ACHIEVED }),
        goal({
          id: 'cancelada',
          priority: 2,
          status: SavingsGoalStatus.CANCELLED,
        }),
        goal({ id: 'activa', priority: 3 }),
      ],
      [{ id: 'savings', balanceCents: 100000 }],
      0,
      '2026-11-29',
    );
    expect(progress.get('hecha')).toMatchObject({ progressPercent: 100 });
    expect(progress.get('cancelada')).toMatchObject({ allocatedCents: 0 });
    expect(progress.get('activa')).toMatchObject({ allocatedCents: 100000 });
  });
});
