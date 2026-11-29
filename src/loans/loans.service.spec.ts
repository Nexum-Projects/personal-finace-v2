import { randomUUID } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import { AccountType } from '../common/enums/account-type.enum';
import { LoanDirection } from '../common/enums/loan-direction.enum';
import { UserTimeZone } from '../common/enums/user-time-zone.enum';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { InsufficientFundsException } from '../common/exceptions/insufficient-funds.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  AccountEntity,
  LoanEntity,
  LoanPaymentEntity,
} from '../database/entities';
import { LoansService } from './loans.service';

type Row = Record<string, unknown> & { id: string };

/** Repositorio en memoria con lo que usa `LoansService`. */
function memoryRepo(rows: Row[], hydrate: (row: Row) => Row = (r) => r) {
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  return {
    rows,
    create: (data: Record<string, unknown>) => ({ ...data }),
    save: (data: Row) => {
      const id = data.id ?? randomUUID();
      const existing = rows.find((r) => r.id === id);
      if (existing) Object.assign(existing, data);
      else
        rows.push({
          ...data,
          id,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      return Promise.resolve({ ...data, id });
    },
    update: (
      where: Record<string, unknown>,
      changes: Record<string, unknown>,
    ) => {
      rows
        .filter((r) => matches(r, where))
        .forEach((r) => Object.assign(r, changes));
      return Promise.resolve();
    },
    findOneBy: (where: Record<string, unknown>) => {
      const row = rows.find((r) => matches(r, where));
      return Promise.resolve(row ? { ...row } : null);
    },
    findOne: ({ where }: { where: Record<string, unknown> }) => {
      const row = rows.find((r) => matches(r, where));
      return Promise.resolve(row ? hydrate(row) : null);
    },
  };
}

const user: AuthenticatedUser = {
  id: 'user-1',
  timeZone: UserTimeZone.AMERICA_GUATEMALA,
} as AuthenticatedUser;

function setup() {
  const accounts: Row[] = [
    {
      id: 'acc-1',
      userId: user.id,
      isActive: true,
      name: 'Banco',
      accountType: AccountType.BANK,
      currentBalanceCents: '100000',
      creditLimitCents: null,
    },
    {
      id: 'acc-2',
      userId: user.id,
      isActive: true,
      name: 'Efectivo',
      accountType: AccountType.CASH,
      currentBalanceCents: '0',
      creditLimitCents: null,
    },
  ];
  const payments: Row[] = [];
  const loans: Row[] = [];
  const accountById = (id: unknown) =>
    accounts.find((a) => a.id === id) ?? null;

  const repos = new Map<unknown, unknown>([
    [AccountEntity, memoryRepo(accounts)],
    [LoanPaymentEntity, memoryRepo(payments)],
    [
      LoanEntity,
      memoryRepo(loans, (loan) => ({
        ...loan,
        account: accountById(loan.accountId),
        payments: payments
          .filter((p) => p.loanId === loan.id)
          .map((p) => ({ ...p, account: accountById(p.accountId) })),
      })),
    ],
  ]);
  const manager = { getRepository: (entity: unknown) => repos.get(entity) };
  const dataSource = {
    manager,
    transaction: async (cb: (m: typeof manager) => Promise<unknown>) =>
      cb(manager),
  } as unknown as DataSource;
  const service = new LoansService(
    dataSource,
    repos.get(LoanEntity) as Repository<LoanEntity>,
  );
  const balance = (id: string) =>
    Number(accounts.find((a) => a.id === id)?.currentBalanceCents);
  return { service, balance, loans };
}

const lent = {
  personName: 'Persona de prueba',
  direction: LoanDirection.LENT,
  principalCents: 50000,
  loanDate: '2026-11-01',
  accountId: 'acc-1',
};

describe('LoansService', () => {
  it('prestar saca dinero de la cuenta y cobrar lo devuelve', async () => {
    const { service, balance } = setup();
    const loan = await service.createLoan(user, lent);
    expect(balance('acc-1')).toBe(50000);

    const withPayment = await service.createPayment(user, loan.id, {
      amountCents: 20000,
      paymentDate: '2026-11-10',
      accountId: 'acc-1',
    });
    expect(balance('acc-1')).toBe(70000);
    expect(withPayment.pendingCents).toBe(30000);
    expect(withPayment.payments).toHaveLength(1);
  });

  it('no presta más de lo disponible', async () => {
    const { service, balance } = setup();
    await expect(
      service.createLoan(user, { ...lent, principalCents: 200000 }),
    ).rejects.toBeInstanceOf(InsufficientFundsException);
    expect(balance('acc-1')).toBe(100000);
  });

  it('recibir un préstamo suma y pagarlo resta', async () => {
    const { service, balance } = setup();
    const loan = await service.createLoan(user, {
      ...lent,
      direction: LoanDirection.BORROWED,
    });
    expect(balance('acc-1')).toBe(150000);
    await service.createPayment(user, loan.id, {
      amountCents: 50000,
      paymentDate: '2026-11-15',
      accountId: 'acc-1',
    });
    expect(balance('acc-1')).toBe(100000);
  });

  it('rechaza un abono mayor que el pendiente sin tocar el saldo', async () => {
    const { service, balance } = setup();
    const loan = await service.createLoan(user, lent);
    await expect(
      service.createPayment(user, loan.id, {
        amountCents: 60000,
        paymentDate: '2026-11-10',
        accountId: 'acc-1',
      }),
    ).rejects.toBeInstanceOf(AppBadRequestException);
    expect(balance('acc-1')).toBe(50000);
  });

  it('eliminar el préstamo revierte el préstamo y sus abonos', async () => {
    const { service, balance, loans } = setup();
    const loan = await service.createLoan(user, lent);
    await service.createPayment(user, loan.id, {
      amountCents: 10000,
      paymentDate: '2026-11-10',
      accountId: 'acc-2',
    });
    await service.deleteLoan(user, loan.id);
    expect(balance('acc-1')).toBe(100000);
    expect(balance('acc-2')).toBe(0);
    expect(loans[0].isActive).toBe(false);
  });

  it('editar el monto y la cuenta revierte en la vieja y aplica en la nueva', async () => {
    const { service, balance } = setup();
    const loan = await service.createLoan(user, {
      ...lent,
      direction: LoanDirection.BORROWED,
    });
    const updated = await service.updateLoan(user, loan.id, {
      accountId: 'acc-2',
      principalCents: 80000,
    });
    expect(balance('acc-1')).toBe(100000);
    expect(balance('acc-2')).toBe(80000);
    expect(updated.principalCents).toBe(80000);
  });

  it('editar y eliminar un abono ajusta el saldo', async () => {
    const { service, balance } = setup();
    const loan = await service.createLoan(user, lent);
    const { payments } = await service.createPayment(user, loan.id, {
      amountCents: 10000,
      paymentDate: '2026-11-10',
      accountId: 'acc-1',
    });
    const paymentId = payments![0].id;
    await service.updatePayment(user, loan.id, paymentId, {
      amountCents: 25000,
    });
    expect(balance('acc-1')).toBe(75000);
    await service.deletePayment(user, loan.id, paymentId);
    expect(balance('acc-1')).toBe(50000);
  });

  it('pide tasa y plazo según el modelo de interés', async () => {
    const { service } = setup();
    await expect(
      service.createLoan(user, {
        ...lent,
        accountId: undefined,
        interestModel: 'FIXED_INSTALLMENT' as never,
        interestRatePercent: 2,
        interestRatePeriod: 'MONTHLY' as never,
      }),
    ).rejects.toBeInstanceOf(AppBadRequestException);
  });

  it('no encuentra préstamos de otro usuario', async () => {
    const { service } = setup();
    const loan = await service.createLoan(user, lent);
    await expect(
      service.findLoanById({ ...user, id: 'user-2' }, loan.id),
    ).rejects.toBeInstanceOf(AppNotFoundException);
  });
});
