import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { spendableCents, todayIn } from '../accounts/credit-card.util';
import { LoanDirection } from '../common/enums/loan-direction.enum';
import { LoanInterestModel } from '../common/enums/loan-interest-model.enum';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { InsufficientFundsException } from '../common/exceptions/insufficient-funds.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { PageMetaDto } from '../common/responses/page-meta.dto';
import { PageResponseDto } from '../common/responses/page-response.dto';
import { validateAndNormalizeOrderBy } from '../common/utils/search.util';
import {
  AccountEntity,
  LoanEntity,
  LoanPaymentEntity,
} from '../database/entities';
import { CreateLoanPaymentDto } from './dto/create-loan-payment.dto';
import { CreateLoanDto } from './dto/create-loan.dto';
import { LoanSearchParamsDto } from './dto/loan-search-params.dto';
import {
  LoanPaymentResponseDto,
  LoanResponseDto,
} from './dto/loan-response.dto';
import { UpdateLoanPaymentDto } from './dto/update-loan-payment.dto';
import { UpdateLoanDto } from './dto/update-loan.dto';
import {
  buildSchedule,
  LoanPaymentInput,
  LoanTerms,
  summarizeLoan,
} from './loan-calc';

@Injectable()
export class LoansService {
  private readonly orderByExpressions: Record<string, string> = {
    created_at: 'loan.createdAt',
    loan_date: 'loan.loanDate',
    principal_cents: 'loan.principalCents',
    person_name: 'loan.personName',
  };

  private readonly allowedOrderByFields = new Set(
    Object.keys(this.orderByExpressions),
  );

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(LoanEntity)
    private readonly loansRepository: Repository<LoanEntity>,
  ) {}

  async createLoan(
    requester: AuthenticatedUser,
    dto: CreateLoanDto,
  ): Promise<LoanResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const loans = manager.getRepository(LoanEntity);
      const loan = loans.create({
        userId: requester.id,
        personName: dto.personName,
        direction: dto.direction,
        principalCents: String(dto.principalCents),
        loanDate: dto.loanDate,
        dueDate: dto.dueDate ?? null,
        note: dto.note ?? null,
        accountId: dto.accountId ?? null,
        interestModel: dto.interestModel ?? LoanInterestModel.NONE,
        interestRatePercent: this.rateToColumn(dto.interestRatePercent),
        interestRatePeriod: dto.interestRatePeriod ?? null,
        termMonths: dto.termMonths ?? null,
        isActive: true,
      });
      this.normalizeInterest(loan);
      this.assertTerms(loan);

      await this.moveBalance(
        manager,
        requester.id,
        loan.accountId,
        this.loanDelta(loan),
        true,
      );
      const saved = await loans.save(loan);
      return this.toResponse(
        await this.findOwnedLoan(manager, saved.id, requester.id),
        requester,
        true,
      );
    });
  }

  async findManyLoans(
    requester: AuthenticatedUser,
    searchParams: LoanSearchParamsDto,
  ) {
    const orderBy = validateAndNormalizeOrderBy(
      searchParams.orderBy,
      this.allowedOrderByFields,
    );
    const qb = this.loansRepository
      .createQueryBuilder('loan')
      .leftJoinAndSelect('loan.account', 'account')
      .leftJoinAndSelect('loan.payments', 'payment', 'payment.is_active = true')
      .where('loan.user_id = :userId', { userId: requester.id })
      .andWhere('loan.is_active = true');

    const searchTerm = searchParams.search?.trim();
    if (searchTerm) {
      qb.andWhere(
        'unaccent(LOWER(loan.person_name)) LIKE unaccent(LOWER(:searchPattern))',
        { searchPattern: `%${searchTerm}%` },
      );
    }
    if (searchParams.direction) {
      qb.andWhere('loan.direction = :direction', {
        direction: searchParams.direction,
      });
    }
    qb.orderBy(
      (orderBy && this.orderByExpressions[orderBy]) ?? 'loan.loanDate',
      orderBy ? searchParams.order : 'DESC',
    ).addOrderBy('loan.createdAt', 'DESC');

    // ponytail: el estado se calcula, así que el filtro por estado y la paginación van en memoria; pasar a SQL si un usuario llega a miles de préstamos.
    const responses = (await qb.getMany())
      .map((loan) => this.toResponse(loan, requester, false))
      .filter(
        (loan) => !searchParams.status || loan.status === searchParams.status,
      );

    if (!searchParams.pagination) {
      return new ListResponseDto(responses);
    }
    const start = (searchParams.page - 1) * searchParams.limit;
    return new PageResponseDto(
      responses.slice(start, start + searchParams.limit),
      new PageMetaDto(searchParams.page, searchParams.limit, responses.length),
    );
  }

  async findLoanById(
    requester: AuthenticatedUser,
    loanId: string,
  ): Promise<LoanResponseDto> {
    const loan = await this.findOwnedLoan(
      this.dataSource.manager,
      loanId,
      requester.id,
    );
    return this.toResponse(loan, requester, true);
  }

  async updateLoan(
    requester: AuthenticatedUser,
    loanId: string,
    dto: UpdateLoanDto,
  ): Promise<LoanResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const loan = await this.findOwnedLoan(manager, loanId, requester.id);
      await this.moveBalance(
        manager,
        requester.id,
        loan.accountId,
        -this.loanDelta(loan),
        false,
      );

      if (dto.personName !== undefined) loan.personName = dto.personName;
      if (dto.principalCents !== undefined) {
        loan.principalCents = String(dto.principalCents);
      }
      if (dto.loanDate !== undefined) loan.loanDate = dto.loanDate;
      if (dto.dueDate !== undefined) loan.dueDate = dto.dueDate;
      if (dto.note !== undefined) loan.note = dto.note;
      if (dto.accountId !== undefined) loan.accountId = dto.accountId;
      if (dto.interestModel !== undefined) {
        loan.interestModel = dto.interestModel;
      }
      if (dto.interestRatePercent !== undefined) {
        loan.interestRatePercent = this.rateToColumn(dto.interestRatePercent);
      }
      if (dto.interestRatePeriod !== undefined) {
        loan.interestRatePeriod = dto.interestRatePeriod;
      }
      if (dto.termMonths !== undefined) loan.termMonths = dto.termMonths;
      this.normalizeInterest(loan);
      this.assertTerms(loan);

      const payments = this.activePayments(loan);
      if (payments.some((p) => p.paymentDate < loan.loanDate)) {
        throw new AppBadRequestException(
          'Loan date cannot be later than its payments',
        );
      }
      this.assertNotOverpaid(loan, payments, requester);

      await this.moveBalance(
        manager,
        requester.id,
        loan.accountId,
        this.loanDelta(loan),
        true,
      );
      // Las relaciones cargadas harían que save() pise `accountId` con la cuenta anterior.
      delete loan.account;
      delete loan.payments;
      await manager.getRepository(LoanEntity).save(loan);
      return this.toResponse(
        await this.findOwnedLoan(manager, loanId, requester.id),
        requester,
        true,
      );
    });
  }

  async deleteLoan(requester: AuthenticatedUser, loanId: string) {
    await this.dataSource.transaction(async (manager) => {
      const loan = await this.findOwnedLoan(manager, loanId, requester.id);
      await this.moveBalance(
        manager,
        requester.id,
        loan.accountId,
        -this.loanDelta(loan),
        false,
      );
      for (const payment of this.activePayments(loan)) {
        await this.moveBalance(
          manager,
          requester.id,
          payment.accountId,
          -this.paymentDelta(loan.direction, payment),
          false,
        );
      }
      await manager
        .getRepository(LoanPaymentEntity)
        .update({ loanId: loan.id, isActive: true }, { isActive: false });
      await manager
        .getRepository(LoanEntity)
        .update({ id: loan.id }, { isActive: false });
    });
  }

  async createPayment(
    requester: AuthenticatedUser,
    loanId: string,
    dto: CreateLoanPaymentDto,
  ): Promise<LoanResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const loan = await this.findOwnedLoan(manager, loanId, requester.id);
      const payment = manager.getRepository(LoanPaymentEntity).create({
        loanId: loan.id,
        userId: requester.id,
        amountCents: String(dto.amountCents),
        paymentDate: dto.paymentDate,
        accountId: dto.accountId ?? null,
        note: dto.note ?? null,
        isActive: true,
      });
      this.assertPayment(
        loan,
        [...this.activePayments(loan), payment],
        payment,
        requester,
      );

      await this.moveBalance(
        manager,
        requester.id,
        payment.accountId,
        this.paymentDelta(loan.direction, payment),
        true,
      );
      await manager.getRepository(LoanPaymentEntity).save(payment);
      return this.toResponse(
        await this.findOwnedLoan(manager, loanId, requester.id),
        requester,
        true,
      );
    });
  }

  async updatePayment(
    requester: AuthenticatedUser,
    loanId: string,
    paymentId: string,
    dto: UpdateLoanPaymentDto,
  ): Promise<LoanResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const loan = await this.findOwnedLoan(manager, loanId, requester.id);
      const payment = this.findPayment(loan, paymentId);
      await this.moveBalance(
        manager,
        requester.id,
        payment.accountId,
        -this.paymentDelta(loan.direction, payment),
        false,
      );

      if (dto.amountCents !== undefined) {
        payment.amountCents = String(dto.amountCents);
      }
      if (dto.paymentDate !== undefined) payment.paymentDate = dto.paymentDate;
      if (dto.accountId !== undefined) payment.accountId = dto.accountId;
      if (dto.note !== undefined) payment.note = dto.note;
      this.assertPayment(loan, this.activePayments(loan), payment, requester);

      await this.moveBalance(
        manager,
        requester.id,
        payment.accountId,
        this.paymentDelta(loan.direction, payment),
        true,
      );
      delete payment.account;
      await manager.getRepository(LoanPaymentEntity).save(payment);
      return this.toResponse(
        await this.findOwnedLoan(manager, loanId, requester.id),
        requester,
        true,
      );
    });
  }

  async deletePayment(
    requester: AuthenticatedUser,
    loanId: string,
    paymentId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const loan = await this.findOwnedLoan(manager, loanId, requester.id);
      const payment = this.findPayment(loan, paymentId);
      await this.moveBalance(
        manager,
        requester.id,
        payment.accountId,
        -this.paymentDelta(loan.direction, payment),
        false,
      );
      await manager
        .getRepository(LoanPaymentEntity)
        .update({ id: payment.id }, { isActive: false });
    });
  }

  /** Efecto del préstamo en la cuenta: prestar saca dinero, recibir lo mete. */
  private loanDelta(loan: LoanEntity): number {
    const amount = Number(loan.principalCents);
    return loan.direction === LoanDirection.LENT ? -amount : amount;
  }

  /** Efecto del abono: cobrar mete dinero, pagar lo saca. */
  private paymentDelta(
    direction: LoanDirection,
    payment: LoanPaymentEntity,
  ): number {
    const amount = Number(payment.amountCents);
    return direction === LoanDirection.LENT ? amount : -amount;
  }

  /** Solo valida fondos y cuenta activa al aplicar un movimiento nuevo; las reversiones no se bloquean. */
  private async moveBalance(
    manager: EntityManager,
    userId: string,
    accountId: string | null,
    delta: number,
    isNewMovement: boolean,
  ): Promise<void> {
    if (!accountId || delta === 0) return;
    const accounts = manager.getRepository(AccountEntity);
    const account = await accounts.findOneBy(
      isNewMovement
        ? { id: accountId, userId, isActive: true }
        : { id: accountId, userId },
    );
    if (!account) {
      throw new AppNotFoundException(
        `Account not found with ID: ${accountId} or it does not belong to the user or is inactive`,
      );
    }
    const spendable = spendableCents(account);
    if (isNewMovement && delta < 0 && -delta > spendable) {
      throw new InsufficientFundsException(spendable, -delta);
    }
    account.currentBalanceCents = String(
      Number(account.currentBalanceCents) + delta,
    );
    await accounts.save(account);
  }

  private async findOwnedLoan(
    manager: EntityManager,
    loanId: string,
    userId: string,
  ): Promise<LoanEntity> {
    const loan = await manager.getRepository(LoanEntity).findOne({
      where: { id: loanId, userId, isActive: true },
      relations: { account: true, payments: { account: true } },
    });
    if (!loan) {
      throw new AppNotFoundException(
        `Loan not found with ID: ${loanId} or it does not belong to the user or is inactive`,
      );
    }
    return loan;
  }

  private findPayment(loan: LoanEntity, paymentId: string): LoanPaymentEntity {
    const payment = this.activePayments(loan).find((p) => p.id === paymentId);
    if (!payment) {
      throw new AppNotFoundException(
        `Loan payment not found with ID: ${paymentId} or it is inactive`,
      );
    }
    return payment;
  }

  private activePayments(loan: LoanEntity): LoanPaymentEntity[] {
    return (loan.payments ?? [])
      .filter((p) => p.isActive)
      .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
  }

  private rateToColumn(rate: number | null | undefined): string | null {
    return rate === undefined || rate === null ? null : String(rate);
  }

  /** Sin interés no se guardan tasa ni plazo; el plazo solo aplica a cuota fija. */
  private normalizeInterest(loan: LoanEntity): void {
    if (loan.interestModel === LoanInterestModel.NONE) {
      loan.interestRatePercent = null;
      loan.interestRatePeriod = null;
    }
    if (loan.interestModel !== LoanInterestModel.FIXED_INSTALLMENT) {
      loan.termMonths = null;
    }
  }

  private assertTerms(loan: LoanEntity): void {
    if (
      loan.interestModel !== LoanInterestModel.NONE &&
      (loan.interestRatePercent === null || loan.interestRatePeriod === null)
    ) {
      throw new AppBadRequestException(
        'interestRatePercent and interestRatePeriod are required when the loan has interest',
      );
    }
    if (
      loan.interestModel === LoanInterestModel.FIXED_INSTALLMENT &&
      !loan.termMonths
    ) {
      throw new AppBadRequestException(
        'termMonths is required for FIXED_INSTALLMENT loans',
      );
    }
  }

  private assertPayment(
    loan: LoanEntity,
    payments: LoanPaymentEntity[],
    payment: LoanPaymentEntity,
    requester: AuthenticatedUser,
  ): void {
    if (payment.paymentDate < loan.loanDate) {
      throw new AppBadRequestException(
        'Payment date cannot be earlier than the loan date',
      );
    }
    this.assertNotOverpaid(loan, payments, requester);
  }

  private assertNotOverpaid(
    loan: LoanEntity,
    payments: LoanPaymentEntity[],
    requester: AuthenticatedUser,
  ): void {
    const summary = summarizeLoan(
      this.terms(loan),
      this.paymentInputs(payments),
      todayIn(requester.timeZone),
    );
    if (summary.pendingCents < 0) {
      throw new AppBadRequestException(
        'Payments exceed the pending amount of the loan',
      );
    }
  }

  private terms(loan: LoanEntity): LoanTerms {
    return {
      principalCents: Number(loan.principalCents),
      loanDate: loan.loanDate,
      dueDate: loan.dueDate,
      interestModel: loan.interestModel,
      interestRatePercent:
        loan.interestRatePercent === null
          ? null
          : Number(loan.interestRatePercent),
      interestRatePeriod: loan.interestRatePeriod,
      termMonths: loan.termMonths,
    };
  }

  private paymentInputs(payments: LoanPaymentEntity[]): LoanPaymentInput[] {
    return payments.map((p) => ({
      amountCents: Number(p.amountCents),
      paymentDate: p.paymentDate,
    }));
  }

  private toResponse(
    loan: LoanEntity,
    requester: AuthenticatedUser,
    detail: boolean,
  ): LoanResponseDto {
    const payments = this.activePayments(loan);
    const terms = this.terms(loan);
    const response = LoanResponseDto.fromEntity(
      loan,
      summarizeLoan(
        terms,
        this.paymentInputs(payments),
        todayIn(requester.timeZone),
      ),
    );
    if (!detail) return response;
    return {
      ...response,
      schedule: buildSchedule(terms),
      payments: payments.map((p) => LoanPaymentResponseDto.fromEntity(p)),
    };
  }
}
