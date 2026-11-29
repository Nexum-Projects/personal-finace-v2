import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BudgetTemplatesService } from '../budget-templates/budget-templates.service';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { PageMetaDto } from '../common/responses/page-meta.dto';
import { PageResponseDto } from '../common/responses/page-response.dto';
import { validateAndNormalizeOrderBy } from '../common/utils/search.util';
import {
  MonthlyPeriodEntity,
  TransactionEntity,
  UserEntity,
} from '../database/entities';
import { CategoryType } from '../common/enums/category-type.enum';
import { CreateMonthlyPeriodDto } from './dto/create-monthly-period.dto';
import { MonthlyPeriodAnalyticsDto } from './dto/monthly-period-analytics.dto';
import { MonthlyPeriodAnalyticsParamsDto } from './dto/monthly-period-analytics-params.dto';
import { MonthlyPeriodResponseDto } from './dto/monthly-period-response.dto';
import { MonthlyPeriodSearchParamsDto } from './dto/monthly-period-search-params.dto';
import { UpdateMonthlyPeriodDto } from './dto/update-monthly-period.dto';

@Injectable()
export class MonthlyPeriodsService {
  private readonly allowedOrderByFields = new Set([
    'created_at',
    'updated_at',
    'year',
    'month',
  ]);

  private readonly orderByExpressions: Record<string, string> = {
    created_at: 'monthlyPeriod.created_at',
    updated_at: 'monthlyPeriod.updated_at',
    year: 'monthlyPeriod.year',
    month: 'monthlyPeriod.month',
  };

  constructor(
    @InjectRepository(MonthlyPeriodEntity)
    private readonly monthlyPeriodsRepository: Repository<MonthlyPeriodEntity>,
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    @InjectRepository(TransactionEntity)
    private readonly transactionsRepository: Repository<TransactionEntity>,
    private readonly budgetTemplatesService: BudgetTemplatesService,
  ) {}

  async createMonthlyPeriod(
    requester: AuthenticatedUser,
    createMonthlyPeriodDto: CreateMonthlyPeriodDto,
  ): Promise<MonthlyPeriodResponseDto> {
    await this.ensureActiveUser(requester.id);

    const existing = await this.monthlyPeriodsRepository.findOneBy({
      year: createMonthlyPeriodDto.year,
      month: createMonthlyPeriodDto.month,
      userId: requester.id,
    });

    if (existing) {
      throw new AppBadRequestException(
        `Monthly period already exists for year ${createMonthlyPeriodDto.year} and month ${createMonthlyPeriodDto.month}`,
      );
    }

    const monthlyPeriod = this.monthlyPeriodsRepository.create({
      year: createMonthlyPeriodDto.year,
      month: createMonthlyPeriodDto.month,
      initialSavingCents: String(createMonthlyPeriodDto.initialSavingCents ?? 0),
      userId: requester.id,
      isActive: true,
    });

    const saved = await this.monthlyPeriodsRepository.save(monthlyPeriod);
    return MonthlyPeriodResponseDto.fromEntity(saved);
  }

  async findMonthlyPeriodById(
    requester: AuthenticatedUser,
    monthlyPeriodId: string,
  ): Promise<MonthlyPeriodResponseDto> {
    const monthlyPeriod = await this.monthlyPeriodsRepository.findOneBy({
      id: monthlyPeriodId,
      userId: requester.id,
    });

    if (!monthlyPeriod) {
      throw new AppNotFoundException(
        `Monthly period not found with ID: ${monthlyPeriodId} or it does not belong to the user`,
      );
    }

    return MonthlyPeriodResponseDto.fromEntity(monthlyPeriod);
  }

  async findManyMonthlyPeriods(
    requester: AuthenticatedUser,
    searchParams: MonthlyPeriodSearchParamsDto,
  ) {
    await this.budgetTemplatesService.ensureCurrentPeriod(requester);
    const orderBy = validateAndNormalizeOrderBy(
      searchParams.orderBy,
      this.allowedOrderByFields,
    );
    const order = searchParams.order ?? 'ASC';

    const qb = this.monthlyPeriodsRepository.createQueryBuilder('monthlyPeriod');
    qb.where('monthlyPeriod.user_id = :userId', { userId: requester.id });

    if (searchParams.year !== undefined) {
      qb.andWhere('monthlyPeriod.year = :year', { year: searchParams.year });
    }

    if (searchParams.month !== undefined) {
      qb.andWhere('monthlyPeriod.month = :month', { month: searchParams.month });
    }

    if (searchParams.startDate) {
      qb.andWhere('monthlyPeriod.created_at::date >= :startDate', {
        startDate: searchParams.startDate,
      });
    }

    if (searchParams.endDate) {
      qb.andWhere('monthlyPeriod.created_at::date <= :endDate', {
        endDate: searchParams.endDate,
      });
    }

    const orderExpression =
      (orderBy && this.orderByExpressions[orderBy]) ?? 'monthlyPeriod.created_at';
    qb.orderBy(orderExpression, order).addOrderBy('monthlyPeriod.created_at', 'DESC');

    if (!searchParams.pagination) {
      const monthlyPeriods = await qb.getMany();
      return new ListResponseDto(
        monthlyPeriods.map((monthlyPeriod) =>
          MonthlyPeriodResponseDto.fromEntity(monthlyPeriod),
        ),
      );
    }

    const [monthlyPeriods, totalObjects] = await qb
      .skip((searchParams.page - 1) * searchParams.limit)
      .take(searchParams.limit)
      .getManyAndCount();

    return new PageResponseDto(
      monthlyPeriods.map((monthlyPeriod) =>
        MonthlyPeriodResponseDto.fromEntity(monthlyPeriod),
      ),
      new PageMetaDto(searchParams.page, searchParams.limit, totalObjects),
    );
  }

  async updateMonthlyPeriod(
    requester: AuthenticatedUser,
    monthlyPeriodId: string,
    updateMonthlyPeriodDto: UpdateMonthlyPeriodDto,
  ): Promise<MonthlyPeriodResponseDto> {
    const monthlyPeriod = await this.monthlyPeriodsRepository.findOneBy({
      id: monthlyPeriodId,
      userId: requester.id,
    });

    if (!monthlyPeriod) {
      throw new AppNotFoundException(
        `Monthly period not found with ID: ${monthlyPeriodId} or it does not belong to the user`,
      );
    }

    if (updateMonthlyPeriodDto.initialSavingCents !== undefined) {
      monthlyPeriod.initialSavingCents = String(
        updateMonthlyPeriodDto.initialSavingCents,
      );
    }

    const saved = await this.monthlyPeriodsRepository.save(monthlyPeriod);
    return MonthlyPeriodResponseDto.fromEntity(saved);
  }

  async deactivateMonthlyPeriod(
    requester: AuthenticatedUser,
    monthlyPeriodId: string,
  ): Promise<void> {
    const monthlyPeriod = await this.monthlyPeriodsRepository.findOneBy({
      id: monthlyPeriodId,
      userId: requester.id,
    });

    if (!monthlyPeriod) {
      throw new AppNotFoundException(
        `Monthly period not found with ID: ${monthlyPeriodId} or it does not belong to the user`,
      );
    }

    monthlyPeriod.isActive = false;
    await this.monthlyPeriodsRepository.save(monthlyPeriod);
  }

  async reactivateMonthlyPeriod(
    requester: AuthenticatedUser,
    monthlyPeriodId: string,
  ): Promise<MonthlyPeriodResponseDto> {
    const monthlyPeriod = await this.monthlyPeriodsRepository.findOneBy({
      id: monthlyPeriodId,
      userId: requester.id,
    });

    if (!monthlyPeriod) {
      throw new AppNotFoundException(
        `Monthly period not found with ID: ${monthlyPeriodId} or it does not belong to the user`,
      );
    }

    if (monthlyPeriod.isActive) {
      return MonthlyPeriodResponseDto.fromEntity(monthlyPeriod);
    }

    const existingActive = await this.monthlyPeriodsRepository.findOne({
      where: {
        year: monthlyPeriod.year,
        month: monthlyPeriod.month,
        userId: requester.id,
        isActive: true,
      },
    });

    if (existingActive && existingActive.id !== monthlyPeriod.id) {
      throw new AppBadRequestException(
        `An active monthly period already exists for year ${monthlyPeriod.year} and month ${monthlyPeriod.month}`,
      );
    }

    monthlyPeriod.isActive = true;
    const saved = await this.monthlyPeriodsRepository.save(monthlyPeriod);
    return MonthlyPeriodResponseDto.fromEntity(saved);
  }

  async getMonthlyPeriodAnalytics(
    requester: AuthenticatedUser,
    params: MonthlyPeriodAnalyticsParamsDto,
  ): Promise<ListResponseDto<MonthlyPeriodAnalyticsDto>> {
    await this.budgetTemplatesService.ensureCurrentPeriod(requester);
    const periods = await this.monthlyPeriodsRepository.find({
      where: {
        userId: requester.id,
        ...(params.year !== undefined ? { year: params.year } : {}),
      },
      order: { year: 'ASC', month: 'ASC' },
    });

    if (periods.length === 0) {
      return new ListResponseDto([]);
    }

    const first = periods[0];
    const last = periods[periods.length - 1];
    const startDate = `${first.year}-${String(first.month).padStart(2, '0')}-01`;
    const endDate = this.getLastDayOfMonth(last.year, last.month);
    const year = 'EXTRACT(YEAR FROM transaction.transaction_date)';
    const month = 'EXTRACT(MONTH FROM transaction.transaction_date)';
    const totals = await this.transactionsRepository
      .createQueryBuilder('transaction')
      .innerJoin('transaction.category', 'category')
      .select(year, 'year')
      .addSelect(month, 'month')
      .addSelect(
        'SUM(CASE WHEN category.category_type = :income THEN transaction.amount_cents ELSE 0 END)',
        'incomeCents',
      )
      .addSelect(
        'SUM(CASE WHEN category.category_type = :expense THEN transaction.amount_cents ELSE 0 END)',
        'expensesCents',
      )
      .where('transaction.user_id = :userId', { userId: requester.id })
      .andWhere('transaction.is_active = true')
      .andWhere(
        'transaction.transaction_date BETWEEN :startDate AND :endDate',
        {
          startDate,
          endDate,
        },
      )
      .setParameters({
        income: CategoryType.INCOME,
        expense: CategoryType.EXPENSE,
      })
      .groupBy(year)
      .addGroupBy(month)
      .getRawMany<{
        year: string;
        month: string;
        incomeCents: string;
        expensesCents: string;
      }>();
    const totalsByMonth = new Map(
      totals.map((row) => [`${row.year}-${row.month}`, row]),
    );

    let previousAccumulatedSaving = 0;
    const analytics: MonthlyPeriodAnalyticsDto[] = [];

    for (const period of periods) {
      const total = totalsByMonth.get(`${period.year}-${period.month}`);
      const incomeCents = Number(total?.incomeCents ?? 0);
      const expensesCents = Number(total?.expensesCents ?? 0);
      const initialSavingCents = Number(period.initialSavingCents);
      const balanceCents = incomeCents - expensesCents - initialSavingCents;
      const finalSavingCents = initialSavingCents + balanceCents;
      const accumulatedSavingCents =
        previousAccumulatedSaving + finalSavingCents;

      previousAccumulatedSaving = accumulatedSavingCents;

      analytics.push({
        monthlyPeriodId: period.id,
        year: period.year,
        month: period.month,
        initialSavingCents,
        incomeCents,
        expensesCents,
        balanceCents,
        finalSavingCents,
        accumulatedSavingCents,
      });
    }

    if (params.order === 'DESC') {
      analytics.reverse();
    }

    return new ListResponseDto(analytics);
  }

  private async ensureActiveUser(userId: string): Promise<UserEntity> {
    const user = await this.usersRepository.findOneBy({ id: userId });
    if (!user) {
      throw new AppNotFoundException(`User not found with ID: ${userId}`);
    }
    if (!user.isActive) {
      throw new Error('User account is not active');
    }
    return user;
  }

  private getLastDayOfMonth(year: number, month: number): string {
    const value = new Date(Date.UTC(year, month, 0));
    return value.toISOString().slice(0, 10);
  }
}
