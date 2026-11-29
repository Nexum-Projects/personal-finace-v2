import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { PageMetaDto } from '../common/responses/page-meta.dto';
import { PageResponseDto } from '../common/responses/page-response.dto';
import { CategoryType } from '../common/enums/category-type.enum';
import { validateAndNormalizeOrderBy } from '../common/utils/search.util';
import {
  CategoryEntity,
  MonthlyBudgetEntity,
  MonthlyPeriodEntity,
  TransactionEntity,
} from '../database/entities';
import { CreateMonthlyBudgetDto } from './dto/create-monthly-budget.dto';
import { MonthlyBudgetAnalyticsDto } from './dto/monthly-budget-analytics.dto';
import { MonthlyBudgetResponseDto } from './dto/monthly-budget-response.dto';
import { MonthlyBudgetSearchParamsDto } from './dto/monthly-budget-search-params.dto';
import { UpdateMonthlyBudgetDto } from './dto/update-monthly-budget.dto';

@Injectable()
export class MonthlyBudgetsService {
  private readonly allowedOrderByFields = new Set([
    'created_at',
    'updated_at',
    'budgeted_cents',
  ]);

  private readonly orderByExpressions: Record<string, string> = {
    created_at: 'monthlyBudget.createdAt',
    updated_at: 'monthlyBudget.updatedAt',
    budgeted_cents: 'monthlyBudget.budgetedCents',
  };

  constructor(
    @InjectRepository(MonthlyBudgetEntity)
    private readonly monthlyBudgetsRepository: Repository<MonthlyBudgetEntity>,
    @InjectRepository(MonthlyPeriodEntity)
    private readonly monthlyPeriodsRepository: Repository<MonthlyPeriodEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoriesRepository: Repository<CategoryEntity>,
    @InjectRepository(TransactionEntity)
    private readonly transactionsRepository: Repository<TransactionEntity>,
  ) {}

  async createMonthlyBudget(
    requester: AuthenticatedUser,
    createMonthlyBudgetDto: CreateMonthlyBudgetDto,
  ): Promise<MonthlyBudgetResponseDto> {
    const monthlyPeriod = await this.monthlyPeriodsRepository.findOneBy({
      id: createMonthlyBudgetDto.monthlyPeriodId,
      userId: requester.id,
    });

    if (!monthlyPeriod) {
      throw new AppNotFoundException(
        `Monthly period not found with ID: ${createMonthlyBudgetDto.monthlyPeriodId} or it does not belong to the user`,
      );
    }

    const category = await this.categoriesRepository.findOneBy({
      id: createMonthlyBudgetDto.categoryId,
      userId: requester.id,
      isActive: true,
    });

    if (!category) {
      throw new AppNotFoundException(
        `Category not found with ID: ${createMonthlyBudgetDto.categoryId} or it does not belong to the user or is inactive`,
      );
    }

    if (category.categoryType !== CategoryType.EXPENSE) {
      throw new AppBadRequestException(
        'Monthly budgets require an expense category',
      );
    }

    const existing = await this.monthlyBudgetsRepository.findOneBy({
      monthlyPeriodId: createMonthlyBudgetDto.monthlyPeriodId,
      categoryId: createMonthlyBudgetDto.categoryId,
    });

    if (existing) {
      throw new AppBadRequestException(
        'Monthly budget already exists for this period and category',
      );
    }

    const monthlyBudget = this.monthlyBudgetsRepository.create({
      budgetedCents: String(createMonthlyBudgetDto.budgetedCents),
      monthlyPeriodId: monthlyPeriod.id,
      categoryId: category.id,
      isActive: true,
    });

    const saved = await this.monthlyBudgetsRepository.save(monthlyBudget);
    saved.monthlyPeriod = monthlyPeriod;
    saved.category = category;
    return MonthlyBudgetResponseDto.fromEntity(saved);
  }

  async findMonthlyBudgetById(
    requester: AuthenticatedUser,
    monthlyBudgetId: string,
  ): Promise<MonthlyBudgetResponseDto> {
    const monthlyBudget = await this.findOwnedMonthlyBudget(
      monthlyBudgetId,
      requester.id,
    );
    return MonthlyBudgetResponseDto.fromEntity(monthlyBudget);
  }

  async findManyMonthlyBudgets(
    requester: AuthenticatedUser,
    searchParams: MonthlyBudgetSearchParamsDto,
  ) {
    const orderBy = validateAndNormalizeOrderBy(
      searchParams.orderBy,
      this.allowedOrderByFields,
    );
    const order = searchParams.order ?? 'ASC';

    const qb = this.monthlyBudgetsRepository
      .createQueryBuilder('monthlyBudget')
      .leftJoinAndSelect('monthlyBudget.monthlyPeriod', 'monthlyPeriod')
      .leftJoinAndSelect('monthlyBudget.category', 'category');

    qb.where('monthlyPeriod.user_id = :userId', { userId: requester.id });

    if (searchParams.monthlyPeriodId) {
      qb.andWhere('monthlyBudget.monthly_period_id = :monthlyPeriodId', {
        monthlyPeriodId: searchParams.monthlyPeriodId,
      });
    }

    if (searchParams.categoryId) {
      qb.andWhere('monthlyBudget.category_id = :categoryId', {
        categoryId: searchParams.categoryId,
      });
    }

    const orderExpression =
      (orderBy && this.orderByExpressions[orderBy]) ?? 'monthlyBudget.createdAt';
    qb.orderBy(orderExpression, order).addOrderBy('monthlyBudget.createdAt', 'DESC');

    if (!searchParams.pagination) {
      const monthlyBudgets = await qb.getMany();
      return new ListResponseDto(
        monthlyBudgets.map((monthlyBudget) =>
          MonthlyBudgetResponseDto.fromEntity(monthlyBudget),
        ),
      );
    }

    const [monthlyBudgets, totalObjects] = await qb
      .skip((searchParams.page - 1) * searchParams.limit)
      .take(searchParams.limit)
      .getManyAndCount();

    return new PageResponseDto(
      monthlyBudgets.map((monthlyBudget) =>
        MonthlyBudgetResponseDto.fromEntity(monthlyBudget),
      ),
      new PageMetaDto(searchParams.page, searchParams.limit, totalObjects),
    );
  }

  async updateMonthlyBudget(
    requester: AuthenticatedUser,
    monthlyBudgetId: string,
    updateMonthlyBudgetDto: UpdateMonthlyBudgetDto,
  ): Promise<MonthlyBudgetResponseDto> {
    const monthlyBudget = await this.findOwnedMonthlyBudget(
      monthlyBudgetId,
      requester.id,
    );

    if (updateMonthlyBudgetDto.budgetedCents !== undefined) {
      monthlyBudget.budgetedCents = String(updateMonthlyBudgetDto.budgetedCents);
    }

    if (updateMonthlyBudgetDto.categoryId) {
      const category = await this.categoriesRepository.findOneBy({
        id: updateMonthlyBudgetDto.categoryId,
        userId: requester.id,
        isActive: true,
      });

      if (!category) {
        throw new AppNotFoundException(
          `Category not found with ID: ${updateMonthlyBudgetDto.categoryId} or it does not belong to the user or is inactive`,
        );
      }

      if (category.categoryType !== CategoryType.EXPENSE) {
        throw new AppBadRequestException(
          'Monthly budgets require an expense category',
        );
      }

      const existing = await this.monthlyBudgetsRepository.findOne({
        where: {
          monthlyPeriodId: monthlyBudget.monthlyPeriodId,
          categoryId: updateMonthlyBudgetDto.categoryId,
        },
      });

      if (existing && existing.id !== monthlyBudget.id) {
        throw new AppBadRequestException(
          'Monthly budget already exists for this period and category',
        );
      }

      monthlyBudget.categoryId = category.id;
      monthlyBudget.category = category;
    }

    const saved = await this.monthlyBudgetsRepository.save(monthlyBudget);
    return MonthlyBudgetResponseDto.fromEntity(saved);
  }

  async deactivateMonthlyBudget(
    requester: AuthenticatedUser,
    monthlyBudgetId: string,
  ): Promise<void> {
    const monthlyBudget = await this.findOwnedMonthlyBudget(
      monthlyBudgetId,
      requester.id,
    );
    monthlyBudget.isActive = false;
    await this.monthlyBudgetsRepository.save(monthlyBudget);
  }

  async reactivateMonthlyBudget(
    requester: AuthenticatedUser,
    monthlyBudgetId: string,
  ): Promise<MonthlyBudgetResponseDto> {
    const monthlyBudget = await this.findOwnedMonthlyBudget(
      monthlyBudgetId,
      requester.id,
    );

    if (monthlyBudget.isActive) {
      return MonthlyBudgetResponseDto.fromEntity(monthlyBudget);
    }

    const existingActive = await this.monthlyBudgetsRepository.findOne({
      where: {
        monthlyPeriodId: monthlyBudget.monthlyPeriodId,
        categoryId: monthlyBudget.categoryId,
        isActive: true,
      },
    });

    if (existingActive && existingActive.id !== monthlyBudget.id) {
      throw new AppBadRequestException(
        'An active monthly budget already exists for this period and category',
      );
    }

    monthlyBudget.isActive = true;
    const saved = await this.monthlyBudgetsRepository.save(monthlyBudget);
    return MonthlyBudgetResponseDto.fromEntity(saved);
  }

  async getMonthlyBudgetAnalytics(
    requester: AuthenticatedUser,
    monthlyPeriodId: string,
  ): Promise<ListResponseDto<MonthlyBudgetAnalyticsDto>> {
    const monthlyPeriod = await this.monthlyPeriodsRepository.findOneBy({
      id: monthlyPeriodId,
      userId: requester.id,
    });

    if (!monthlyPeriod) {
      throw new AppNotFoundException(
        `Monthly period not found: ${monthlyPeriodId}`,
      );
    }

    const monthlyBudgets = await this.monthlyBudgetsRepository.find({
      where: {
        monthlyPeriodId,
        isActive: true,
        category: { categoryType: CategoryType.EXPENSE },
      },
      relations: { category: true },
      order: {
        createdAt: 'ASC',
      },
    });

    if (monthlyBudgets.length === 0) {
      return new ListResponseDto([]);
    }

    const startDate = `${monthlyPeriod.year}-${String(monthlyPeriod.month).padStart(2, '0')}-01`;
    const endDate = this.getLastDayOfMonth(
      monthlyPeriod.year,
      monthlyPeriod.month,
    );
    const expenseRows = await this.transactionsRepository
      .createQueryBuilder('transaction')
      .select('transaction.category_id', 'categoryId')
      .addSelect('COALESCE(SUM(transaction.amount_cents), 0)', 'spentCents')
      .where('transaction.user_id = :userId', { userId: requester.id })
      .andWhere('transaction.is_active = true')
      .andWhere('transaction.category_id IN (:...categoryIds)', {
        categoryIds: monthlyBudgets.map((budget) => budget.categoryId),
      })
      .andWhere('transaction.transaction_date >= :startDate', { startDate })
      .andWhere('transaction.transaction_date <= :endDate', { endDate })
      .groupBy('transaction.category_id')
      .getRawMany<{ categoryId: string; spentCents: string }>();

    const spentByCategory = new Map<string, number>(
      expenseRows.map((row) => [row.categoryId, Number(row.spentCents ?? 0)]),
    );

    return new ListResponseDto(
      monthlyBudgets.map((budget) => {
        const spentCents = spentByCategory.get(budget.categoryId) ?? 0;
        const budgetedCents = Number(budget.budgetedCents);

        return {
          monthlyBudgetId: budget.id,
          categoryId: budget.category.id,
          categoryName: budget.category.name,
          budgetedCents,
          spentCents,
          remainingCents: budgetedCents - spentCents,
        };
      }),
    );
  }

  private async findOwnedMonthlyBudget(
    monthlyBudgetId: string,
    userId: string,
  ): Promise<MonthlyBudgetEntity> {
    const monthlyBudget = await this.monthlyBudgetsRepository.findOne({
      where: {
        id: monthlyBudgetId,
      },
      relations: {
        monthlyPeriod: true,
        category: true,
      },
    });

    if (!monthlyBudget || monthlyBudget.monthlyPeriod.userId !== userId) {
      throw new AppNotFoundException(
        `Monthly budget not found with ID: ${monthlyBudgetId} or it does not belong to the user`,
      );
    }

    return monthlyBudget;
  }

  private getLastDayOfMonth(year: number, month: number): string {
    const value = new Date(Date.UTC(year, month, 0));
    return value.toISOString().slice(0, 10);
  }
}
