import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { InsufficientFundsException } from '../common/exceptions/insufficient-funds.exception';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { PageMetaDto } from '../common/responses/page-meta.dto';
import { PageResponseDto } from '../common/responses/page-response.dto';
import { CategoryType } from '../common/enums/category-type.enum';
import { validateAndNormalizeOrderBy } from '../common/utils/search.util';
import {
  AccountEntity,
  CategoryEntity,
  TransactionEntity,
  UserEntity,
} from '../database/entities';
import { AnalyticsDateParamsDto } from './dto/analytics-date-params.dto';
import { AnalyticsParamsDto } from './dto/analytics-params.dto';
import { AnalyticsSummaryDto } from './dto/analytics-summary.dto';
import { CategoryBreakdownDto } from './dto/category-breakdown.dto';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { TransactionResponseDto } from './dto/transaction-response.dto';
import { TransactionSearchParamsDto } from './dto/transaction-search-params.dto';
import { TrendDataDto } from './dto/trend-data.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { spendableCents } from '../accounts/credit-card.util';

@Injectable()
export class TransactionsService {
  private readonly allowedOrderByFields = new Set([
    'created_at',
    'updated_at',
    'transaction_date',
    'amount_cents',
    'description',
  ]);

  private readonly orderByExpressions: Record<string, string> = {
    created_at: 'transaction.createdAt',
    updated_at: 'transaction.updatedAt',
    transaction_date: 'transaction.transactionDate',
    amount_cents: 'transaction.amountCents',
    description: 'transaction.description',
  };

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(TransactionEntity)
    private readonly transactionsRepository: Repository<TransactionEntity>,
    @InjectRepository(AccountEntity)
    private readonly accountsRepository: Repository<AccountEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoriesRepository: Repository<CategoryEntity>,
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async createTransaction(
    requester: AuthenticatedUser,
    createTransactionDto: CreateTransactionDto,
  ): Promise<TransactionResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const accountRepository = manager.getRepository(AccountEntity);
      const categoryRepository = manager.getRepository(CategoryEntity);
      const transactionRepository = manager.getRepository(TransactionEntity);
      const userRepository = manager.getRepository(UserEntity);

      const account = await accountRepository.findOneBy({
        id: createTransactionDto.accountId,
        userId: requester.id,
        isActive: true,
      });

      if (!account) {
        throw new AppNotFoundException(
          `Account not found with ID: ${createTransactionDto.accountId} or it does not belong to the user or is inactive`,
        );
      }

      const category = await categoryRepository.findOneBy({
        id: createTransactionDto.categoryId,
        userId: requester.id,
        isActive: true,
      });

      if (!category) {
        throw new AppNotFoundException(
          `Category not found with ID: ${createTransactionDto.categoryId} or it does not belong to the user or is inactive`,
        );
      }

      const user = await userRepository.findOneBy({ id: requester.id });
      if (!user) {
        throw new AppNotFoundException(
          `User not found with ID: ${requester.id}`,
        );
      }

      const amountCents = createTransactionDto.amountCents;
      const spendable = spendableCents(account);

      if (
        category.categoryType === CategoryType.EXPENSE &&
        amountCents > spendable
      ) {
        throw new InsufficientFundsException(spendable, amountCents);
      }

      const transaction = transactionRepository.create({
        amountCents: String(amountCents),
        description: createTransactionDto.description,
        transactionDate: createTransactionDto.transactionDate,
        accountId: account.id,
        categoryId: category.id,
        userId: user.id,
        isActive: true,
      });

      const saved = await transactionRepository.save(transaction);
      await this.updateAccountBalance(
        accountRepository,
        account,
        category.categoryType,
        amountCents,
        true,
      );

      saved.account = account;
      saved.category = category;
      return TransactionResponseDto.fromEntity(saved);
    });
  }

  async findTransactionById(
    requester: AuthenticatedUser,
    transactionId: string,
  ): Promise<TransactionResponseDto> {
    const transaction = await this.findActiveTransaction(
      transactionId,
      requester.id,
    );
    return TransactionResponseDto.fromEntity(transaction);
  }

  async findManyTransactions(
    requester: AuthenticatedUser,
    searchParams: TransactionSearchParamsDto,
  ) {
    const searchTerm = searchParams.search?.trim() || null;
    const orderBy = validateAndNormalizeOrderBy(
      searchParams.orderBy,
      this.allowedOrderByFields,
    );
    const order = searchParams.order ?? 'ASC';

    const qb = this.transactionsRepository
      .createQueryBuilder('transaction')
      .leftJoinAndSelect('transaction.account', 'account')
      .leftJoinAndSelect('transaction.category', 'category');

    qb.where('transaction.user_id = :userId', { userId: requester.id })
      .andWhere('transaction.is_active = true')
      .andWhere('account.is_active = true');

    if (searchTerm) {
      qb.andWhere(
        new Brackets((searchBuilder) => {
          searchBuilder
            .where(
              'unaccent(LOWER(transaction.description)) LIKE unaccent(LOWER(:searchPattern))',
              {
                searchPattern: `%${searchTerm}%`,
              },
            )
            .orWhere(
              'unaccent(LOWER(category.name)) LIKE unaccent(LOWER(:searchPattern))',
              {
                searchPattern: `%${searchTerm}%`,
              },
            )
            .orWhere(
              'unaccent(LOWER(account.name)) LIKE unaccent(LOWER(:searchPattern))',
              {
                searchPattern: `%${searchTerm}%`,
              },
            );
        }),
      );
    }

    if (searchParams.accountType) {
      qb.andWhere('account.account_type = :accountType', {
        accountType: searchParams.accountType,
      });
    }

    if (searchParams.categoryType) {
      qb.andWhere('category.category_type = :categoryType', {
        categoryType: searchParams.categoryType,
      });
    }

    if (searchParams.startDate) {
      qb.andWhere('transaction.transaction_date >= :startDate', {
        startDate: searchParams.startDate,
      });
    }

    if (searchParams.endDate) {
      qb.andWhere('transaction.transaction_date <= :endDate', {
        endDate: searchParams.endDate,
      });
    }

    if (searchParams.accountId) {
      qb.andWhere('transaction.account_id = :accountId', {
        accountId: searchParams.accountId,
      });
    }

    if (searchParams.categoryId) {
      qb.andWhere('transaction.category_id = :categoryId', {
        categoryId: searchParams.categoryId,
      });
    }

    const orderExpression =
      (orderBy && this.orderByExpressions[orderBy]) ?? 'transaction.createdAt';
    qb.orderBy(orderExpression, order).addOrderBy(
      'transaction.createdAt',
      'DESC',
    );

    if (!searchParams.pagination) {
      const transactions = await qb.getMany();
      return new ListResponseDto(
        transactions.map((transaction) =>
          TransactionResponseDto.fromEntity(transaction),
        ),
      );
    }

    const [transactions, totalObjects] = await qb
      .skip((searchParams.page - 1) * searchParams.limit)
      .take(searchParams.limit)
      .getManyAndCount();

    return new PageResponseDto(
      transactions.map((transaction) =>
        TransactionResponseDto.fromEntity(transaction),
      ),
      new PageMetaDto(searchParams.page, searchParams.limit, totalObjects),
    );
  }

  async updateTransaction(
    requester: AuthenticatedUser,
    transactionId: string,
    updateTransactionDto: UpdateTransactionDto,
  ): Promise<TransactionResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const transactionRepository = manager.getRepository(TransactionEntity);
      const accountRepository = manager.getRepository(AccountEntity);
      const categoryRepository = manager.getRepository(CategoryEntity);

      const transaction = await transactionRepository.findOne({
        where: {
          id: transactionId,
          userId: requester.id,
          isActive: true,
        },
        relations: {
          account: true,
          category: true,
        },
      });

      if (!transaction) {
        throw new AppNotFoundException(
          `Transaction not found with ID: ${transactionId} or it does not belong to the user or is inactive`,
        );
      }

      const oldAmountCents = Number(transaction.amountCents);
      const oldCategory = transaction.category;

      const newAmountCents =
        updateTransactionDto.amountCents !== undefined
          ? updateTransactionDto.amountCents
          : oldAmountCents;

      let newCategory = oldCategory;
      if (
        updateTransactionDto.categoryId !== undefined &&
        updateTransactionDto.categoryId !== transaction.categoryId
      ) {
        const category = await categoryRepository.findOneBy({
          id: updateTransactionDto.categoryId,
          userId: requester.id,
          isActive: true,
        });
        if (!category) {
          throw new AppNotFoundException(
            `Category not found with ID: ${updateTransactionDto.categoryId} or it does not belong to the user or is inactive`,
          );
        }
        newCategory = category;
      }

      const amountChanged =
        updateTransactionDto.amountCents !== undefined &&
        newAmountCents !== oldAmountCents;
      const categoryChanged =
        updateTransactionDto.categoryId !== undefined &&
        newCategory.id !== oldCategory.id;

      if (amountChanged || categoryChanged) {
        await this.updateAccountBalance(
          accountRepository,
          transaction.account,
          oldCategory.categoryType,
          oldAmountCents,
          false,
        );

        const spendableAfterRevert = spendableCents(transaction.account);
        if (
          newCategory.categoryType === CategoryType.EXPENSE &&
          newAmountCents > spendableAfterRevert
        ) {
          throw new InsufficientFundsException(
            spendableAfterRevert,
            newAmountCents,
          );
        }

        await this.updateAccountBalance(
          accountRepository,
          transaction.account,
          newCategory.categoryType,
          newAmountCents,
          true,
        );
      }

      if (updateTransactionDto.amountCents !== undefined) {
        transaction.amountCents = String(newAmountCents);
      }

      if (updateTransactionDto.description !== undefined) {
        transaction.description = updateTransactionDto.description;
      }

      if (updateTransactionDto.transactionDate !== undefined) {
        transaction.transactionDate = updateTransactionDto.transactionDate;
      }

      if (
        updateTransactionDto.categoryId !== undefined &&
        newCategory.id !== oldCategory.id
      ) {
        transaction.categoryId = newCategory.id;
        transaction.category = newCategory;
      }

      const saved = await transactionRepository.save(transaction);

      saved.account = transaction.account;
      saved.category = newCategory;
      return TransactionResponseDto.fromEntity(saved);
    });
  }

  async cancelTransaction(
    requester: AuthenticatedUser,
    transactionId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const transactionRepository = manager.getRepository(TransactionEntity);
      const accountRepository = manager.getRepository(AccountEntity);

      const transaction = await transactionRepository.findOne({
        where: {
          id: transactionId,
          userId: requester.id,
          isActive: true,
        },
        relations: {
          account: true,
          category: true,
        },
      });

      if (!transaction) {
        throw new AppNotFoundException(
          `Transaction not found with ID: ${transactionId} or it does not belong to the user or is inactive`,
        );
      }

      await this.updateAccountBalance(
        accountRepository,
        transaction.account,
        transaction.category.categoryType,
        Number(transaction.amountCents),
        false,
      );

      transaction.isActive = false;
      await transactionRepository.save(transaction);
    });
  }

  async getAnalyticsSummary(
    requester: AuthenticatedUser,
    params: AnalyticsDateParamsDto,
  ): Promise<AnalyticsSummaryDto> {
    const totalIncome = await this.getTotalByCategoryType(
      requester.id,
      CategoryType.INCOME,
      params.startDate,
      params.endDate,
    );
    const totalExpenses = await this.getTotalByCategoryType(
      requester.id,
      CategoryType.EXPENSE,
      params.startDate,
      params.endDate,
    );
    const totalBalance = await this.getTotalBalance(requester.id);
    const totalAccounts = await this.accountsRepository.countBy({
      userId: requester.id,
      isActive: true,
    });
    const netAmount = totalIncome - totalExpenses;

    return {
      totalIncomeCents: totalIncome,
      totalExpensesCents: totalExpenses,
      totalBalanceCents: totalBalance,
      totalAccounts,
      netAmountCents: netAmount,
      growthPercentage: await this.calculateGrowthPercentage(
        requester.id,
        params.startDate,
        params.endDate,
        netAmount,
      ),
      savingsCents: netAmount,
    };
  }

  async getExpenseCategoryBreakdown(
    requester: AuthenticatedUser,
    params: AnalyticsDateParamsDto,
  ): Promise<ListResponseDto<CategoryBreakdownDto>> {
    return new ListResponseDto(
      await this.getCategoryBreakdown(
        requester.id,
        CategoryType.EXPENSE,
        params.startDate,
        params.endDate,
      ),
    );
  }

  async getIncomeCategoryBreakdown(
    requester: AuthenticatedUser,
    params: AnalyticsDateParamsDto,
  ): Promise<ListResponseDto<CategoryBreakdownDto>> {
    return new ListResponseDto(
      await this.getCategoryBreakdown(
        requester.id,
        CategoryType.INCOME,
        params.startDate,
        params.endDate,
      ),
    );
  }

  async getTrends(
    requester: AuthenticatedUser,
    params: AnalyticsParamsDto,
  ): Promise<ListResponseDto<TrendDataDto>> {
    const dateExpression = this.getTrendDateExpression(params.groupBy);
    const rawResults = await this.transactionsRepository
      .createQueryBuilder('transaction')
      .innerJoin('transaction.category', 'category')
      .select(`${dateExpression}`, 'date')
      .addSelect(
        "COALESCE(SUM(CASE WHEN category.category_type = 'INCOME' THEN transaction.amount_cents ELSE 0 END), 0)",
        'incomeCents',
      )
      .addSelect(
        "COALESCE(SUM(CASE WHEN category.category_type = 'EXPENSE' THEN transaction.amount_cents ELSE 0 END), 0)",
        'expensesCents',
      )
      .addSelect(
        "COALESCE(SUM(CASE WHEN category.category_type = 'INCOME' THEN transaction.amount_cents ELSE 0 END), 0) - COALESCE(SUM(CASE WHEN category.category_type = 'EXPENSE' THEN transaction.amount_cents ELSE 0 END), 0)",
        'netAmountCents',
      )
      .where('transaction.user_id = :userId', { userId: requester.id })
      .andWhere('transaction.is_active = true')
      .andWhere(
        params.startDate
          ? 'transaction.transaction_date >= :startDate'
          : '1 = 1',
        { startDate: params.startDate },
      )
      .andWhere(
        params.endDate ? 'transaction.transaction_date <= :endDate' : '1 = 1',
        { endDate: params.endDate },
      )
      .groupBy('date')
      .orderBy('date', 'ASC')
      .getRawMany<{
        date: string | Date;
        incomeCents: string;
        expensesCents: string;
        netAmountCents: string;
      }>();

    const totalBalance = await this.getTotalBalance(requester.id);

    return new ListResponseDto(
      rawResults.map((row) => {
        const incomeCents = Number(row.incomeCents ?? 0);
        const expensesCents = Number(row.expensesCents ?? 0);
        const netAmountCents = Number(row.netAmountCents ?? 0);

        return {
          date: this.normalizeDateValue(row.date),
          incomeCents,
          expensesCents,
          netAmountCents,
          balanceCents: totalBalance,
          savingsCents: netAmountCents,
        };
      }),
    );
  }

  private async findActiveTransaction(
    transactionId: string,
    userId: string,
  ): Promise<TransactionEntity> {
    const transaction = await this.transactionsRepository.findOne({
      where: {
        id: transactionId,
        userId,
        isActive: true,
      },
      relations: {
        account: true,
        category: true,
      },
    });

    if (!transaction) {
      throw new AppNotFoundException(
        `Transaction not found with ID: ${transactionId} or it does not belong to the user or is inactive`,
      );
    }

    return transaction;
  }

  private async updateAccountBalance(
    accountRepository: Repository<AccountEntity>,
    account: AccountEntity,
    categoryType: CategoryType,
    amountCents: number,
    isAdd: boolean,
  ): Promise<void> {
    const currentBalance = Number(account.currentBalanceCents);
    const newBalance =
      categoryType === CategoryType.INCOME
        ? isAdd
          ? currentBalance + amountCents
          : currentBalance - amountCents
        : isAdd
          ? currentBalance - amountCents
          : currentBalance + amountCents;

    account.currentBalanceCents = String(newBalance);
    await accountRepository.save(account);
  }

  private async getTotalBalance(userId: string): Promise<number> {
    const result = await this.accountsRepository
      .createQueryBuilder('account')
      .select('COALESCE(SUM(account.current_balance_cents), 0)', 'total')
      .where('account.user_id = :userId', { userId })
      .andWhere('account.is_active = true')
      .getRawOne<{ total: string }>();

    return Number(result?.total ?? 0);
  }

  private async getTotalByCategoryType(
    userId: string,
    categoryType: CategoryType,
    startDate?: string,
    endDate?: string,
  ): Promise<number> {
    const qb = this.transactionsRepository
      .createQueryBuilder('transaction')
      .innerJoin('transaction.category', 'category')
      .select('COALESCE(SUM(transaction.amount_cents), 0)', 'total')
      .where('transaction.user_id = :userId', { userId })
      .andWhere('transaction.is_active = true')
      .andWhere('category.category_type = :categoryType', { categoryType });

    if (startDate) {
      qb.andWhere('transaction.transaction_date >= :startDate', { startDate });
    }

    if (endDate) {
      qb.andWhere('transaction.transaction_date <= :endDate', { endDate });
    }

    const result = await qb.getRawOne<{ total: string }>();
    return Number(result?.total ?? 0);
  }

  private async getCategoryBreakdown(
    userId: string,
    categoryType: CategoryType,
    startDate?: string,
    endDate?: string,
  ): Promise<CategoryBreakdownDto[]> {
    const totalAmount = await this.getTotalByCategoryType(
      userId,
      categoryType,
      startDate,
      endDate,
    );

    if (totalAmount === 0) {
      return [];
    }

    const qb = this.categoriesRepository
      .createQueryBuilder('category')
      .innerJoin(
        TransactionEntity,
        'transaction',
        'transaction.category_id = category.id',
      )
      .select('category.id', 'categoryId')
      .addSelect('category.name', 'categoryName')
      .addSelect(
        'COALESCE(SUM(transaction.amount_cents), 0)',
        'totalAmountCents',
      )
      .addSelect('COUNT(transaction.id)', 'transactionCount')
      .where('category.user_id = :userId', { userId })
      .andWhere('category.category_type = :categoryType', { categoryType })
      .andWhere('category.is_active = true')
      .andWhere('transaction.is_active = true');

    if (startDate) {
      qb.andWhere('transaction.transaction_date >= :startDate', { startDate });
    }

    if (endDate) {
      qb.andWhere('transaction.transaction_date <= :endDate', { endDate });
    }

    const rows = await qb
      .groupBy('category.id')
      .addGroupBy('category.name')
      // Avoid relying on a camelCase raw alias in ORDER BY; Postgres/TypeORM
      // can fold it differently than the selected alias and break the dashboard.
      .orderBy('COALESCE(SUM(transaction.amount_cents), 0)', 'DESC')
      .getRawMany<{
        categoryId: string;
        categoryName: string;
        totalAmountCents: string;
        transactionCount: string;
      }>();

    return rows.map((row) => {
      const amountCents = Number(row.totalAmountCents ?? 0);
      return {
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        totalAmountCents: amountCents,
        percentage: Number(((amountCents / totalAmount) * 100).toFixed(2)),
        transactionCount: Number(row.transactionCount ?? 0),
      };
    });
  }

  private async calculateGrowthPercentage(
    userId: string,
    startDate: string | undefined,
    endDate: string | undefined,
    currentNetAmount: number,
  ): Promise<number> {
    if (!startDate || !endDate) {
      return 0;
    }

    const start = this.parseDateOnly(startDate);
    const end = this.parseDateOnly(endDate);
    const daysBetween = Math.round(
      (end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000),
    );

    const previousStartDate = this.formatDateOnly(
      new Date(start.getTime() - (daysBetween + 1) * 24 * 60 * 60 * 1000),
    );
    const previousEndDate = this.formatDateOnly(
      new Date(start.getTime() - 24 * 60 * 60 * 1000),
    );

    const previousIncome = await this.getTotalByCategoryType(
      userId,
      CategoryType.INCOME,
      previousStartDate,
      previousEndDate,
    );
    const previousExpenses = await this.getTotalByCategoryType(
      userId,
      CategoryType.EXPENSE,
      previousStartDate,
      previousEndDate,
    );
    const previousNetAmount = previousIncome - previousExpenses;

    if (previousNetAmount === 0) {
      return currentNetAmount > 0 ? 100 : 0;
    }

    return Number(
      ((currentNetAmount - previousNetAmount) / previousNetAmount) * 2,
    );
  }

  private getTrendDateExpression(groupBy: string): string {
    switch (groupBy) {
      case 'day':
        return 'transaction.transaction_date';
      case 'week':
        return "DATE_TRUNC('week', transaction.transaction_date)::date";
      case 'year':
        return "DATE_TRUNC('year', transaction.transaction_date)::date";
      case 'month':
      default:
        return "DATE_TRUNC('month', transaction.transaction_date)::date";
    }
  }

  private normalizeDateValue(value: string | Date): string {
    if (value instanceof Date) {
      return value.toISOString().slice(0, 10);
    }

    return String(value).slice(0, 10);
  }

  private parseDateOnly(value: string): Date {
    return new Date(`${value}T00:00:00Z`);
  }

  private formatDateOnly(value: Date): string {
    return value.toISOString().slice(0, 10);
  }
}
