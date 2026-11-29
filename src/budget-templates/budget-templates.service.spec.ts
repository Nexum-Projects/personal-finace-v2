import { DataSource, Repository } from 'typeorm';
import { CategoryType } from '../common/enums/category-type.enum';
import { UserTimeZone } from '../common/enums/user-time-zone.enum';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  BudgetTemplateEntity,
  MonthlyBudgetEntity,
  MonthlyPeriodEntity,
} from '../database/entities';
import { BudgetTemplatesService } from './budget-templates.service';

const user = {
  id: 'user-1',
  timeZone: UserTimeZone.AMERICA_GUATEMALA,
} as AuthenticatedUser;

const category = (
  id: string,
  isActive = true,
  type = CategoryType.EXPENSE,
) => ({
  id,
  name: id,
  isActive,
  categoryType: type,
});

const template = {
  id: 'tpl-1',
  userId: user.id,
  initialSavingCents: '50000',
  items: [
    { categoryId: 'food', budgetedCents: '200000', category: category('food') },
    {
      categoryId: 'old',
      budgetedCents: '1000',
      category: category('old', false),
    },
  ],
};

function setup({
  periodExists = false,
  storedTemplate = template as unknown,
  insertedRaw = [{ id: 'period-1' }] as unknown[],
  categories = [] as unknown[],
  budgets = [] as unknown[],
} = {}) {
  const periodValues: unknown[] = [];
  const budgetInserts: unknown[] = [];
  const queryBuilder = {
    insert: () => queryBuilder,
    into: () => queryBuilder,
    values: (v: unknown) => (periodValues.push(v), queryBuilder),
    orIgnore: () => queryBuilder,
    returning: () => queryBuilder,
    execute: () => Promise.resolve({ raw: insertedRaw }),
  };
  const manager = {
    createQueryBuilder: () => queryBuilder,
    getRepository: () => ({
      insert: (rows: unknown) => (budgetInserts.push(rows), Promise.resolve()),
    }),
  };
  const dataSource = {
    transaction: jest.fn((cb: (m: typeof manager) => Promise<unknown>) =>
      cb(manager),
    ),
    getRepository: () => ({ findBy: () => Promise.resolve(categories) }),
  };
  const periods = {
    existsBy: jest.fn(() => Promise.resolve(periodExists)),
    findOneBy: () =>
      Promise.resolve({ id: 'period-1', initialSavingCents: '0' }),
  };
  const service = new BudgetTemplatesService(
    {
      findOne: () => Promise.resolve(storedTemplate),
    } as unknown as Repository<BudgetTemplateEntity>,
    periods as unknown as Repository<MonthlyPeriodEntity>,
    {
      find: () => Promise.resolve(budgets),
    } as unknown as Repository<MonthlyBudgetEntity>,
    dataSource as unknown as DataSource,
  );
  return { service, dataSource, periods, periodValues, budgetInserts };
}

describe('BudgetTemplatesService.ensureCurrentPeriod', () => {
  beforeAll(() => {
    // 1 dic 2026 a las 05:00 UTC = 30 nov 23:00 en Guatemala.
    jest.useFakeTimers({ now: new Date('2026-12-01T05:00:00Z') });
  });
  afterAll(() => jest.useRealTimers());

  it('creates the period of the user month with the usable template lines', async () => {
    const { service, periods, periodValues, budgetInserts } = setup();
    await service.ensureCurrentPeriod(user);
    expect(periods.existsBy).toHaveBeenCalledWith({
      userId: user.id,
      year: 2026,
      month: 11,
    });
    expect(periodValues).toEqual([
      expect.objectContaining({
        year: 2026,
        month: 11,
        initialSavingCents: '50000',
      }),
    ]);
    expect(budgetInserts).toEqual([
      [
        {
          monthlyPeriodId: 'period-1',
          categoryId: 'food',
          budgetedCents: '200000',
          isActive: true,
        },
      ],
    ]);
  });

  it('does nothing when the month already has a period', async () => {
    const { service, dataSource } = setup({ periodExists: true });
    await service.ensureCurrentPeriod(user);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('does nothing without a template or without usable lines', async () => {
    for (const storedTemplate of [
      null,
      { ...template, items: [template.items[1]] },
    ]) {
      const { service, dataSource } = setup({ storedTemplate });
      await service.ensureCurrentPeriod(user);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    }
  });

  it('skips the budgets when a concurrent request created the period', async () => {
    const { service, budgetInserts } = setup({ insertedRaw: [] });
    await service.ensureCurrentPeriod(user);
    expect(budgetInserts).toEqual([]);
  });

  it('never throws', async () => {
    const { service, periods } = setup();
    periods.existsBy.mockRejectedValueOnce(new Error('db down'));
    await expect(service.ensureCurrentPeriod(user)).resolves.toBeUndefined();
  });
});

describe('BudgetTemplatesService validation', () => {
  const item = (categoryId: string) => ({ categoryId, budgetedCents: 100 });

  it('rejects repeated categories', async () => {
    const { service } = setup();
    await expect(
      service.saveTemplate(user, { items: [item('a'), item('a')] }),
    ).rejects.toBeInstanceOf(AppBadRequestException);
  });

  it('rejects missing or inactive categories', async () => {
    const { service } = setup({ categories: [] });
    await expect(
      service.saveTemplate(user, { items: [item('a')] }),
    ).rejects.toBeInstanceOf(AppNotFoundException);
  });

  it('rejects income categories', async () => {
    const { service } = setup({
      categories: [category('a', true, CategoryType.INCOME)],
    });
    await expect(
      service.saveTemplate(user, { items: [item('a')] }),
    ).rejects.toBeInstanceOf(AppBadRequestException);
  });

  it('rejects saving a period without usable budgets as template', async () => {
    const { service } = setup({
      budgets: [
        {
          categoryId: 'old',
          budgetedCents: '1',
          category: category('old', false),
        },
      ],
    });
    await expect(
      service.saveFromPeriod(user, 'period-1'),
    ).rejects.toBeInstanceOf(AppBadRequestException);
  });
});
