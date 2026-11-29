import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { todayIn } from '../accounts/credit-card.util';
import { SavingsGoalStatus } from '../common/enums/savings-goal-status.enum';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { AccountEntity, SavingsGoalEntity } from '../database/entities';
import { AnalyticsParamsDto } from '../transactions/dto/analytics-params.dto';
import { TransactionsService } from '../transactions/transactions.service';
import { CreateSavingsGoalDto } from './dto/create-savings-goal.dto';
import { SavingsGoalResponseDto } from './dto/savings-goal-response.dto';
import { SavingsGoalSearchParamsDto } from './dto/savings-goal-search-params.dto';
import { UpdateSavingsGoalDto } from './dto/update-savings-goal.dto';
import {
  averageMonthlyNet,
  closedMonthsWindow,
  computeGoalsProgress,
} from './savings-goal-calc';

@Injectable()
export class SavingsGoalsService {
  constructor(
    @InjectRepository(SavingsGoalEntity)
    private readonly goalsRepository: Repository<SavingsGoalEntity>,
    @InjectRepository(AccountEntity)
    private readonly accountsRepository: Repository<AccountEntity>,
    private readonly transactionsService: TransactionsService,
  ) {}

  async createGoal(
    requester: AuthenticatedUser,
    dto: CreateSavingsGoalDto,
  ): Promise<SavingsGoalResponseDto> {
    const accounts = await this.ownedAccounts(requester.id, dto.accountIds);
    const goals = await this.activeGoals(requester.id);
    const saved = await this.goalsRepository.save(
      this.goalsRepository.create({
        userId: requester.id,
        name: dto.name,
        targetAmountCents: String(dto.targetAmountCents),
        targetDate: dto.targetDate ?? null,
        priority:
          dto.priority ?? Math.max(0, ...goals.map((g) => g.priority)) + 1,
        status: SavingsGoalStatus.ACTIVE,
        cancelledAt: null,
        isActive: true,
        accounts,
      }),
    );
    return this.findGoalById(requester, saved.id);
  }

  async findManyGoals(
    requester: AuthenticatedUser,
    params: SavingsGoalSearchParamsDto,
  ): Promise<ListResponseDto<SavingsGoalResponseDto>> {
    const responses = await this.withProgress(
      requester,
      await this.activeGoals(requester.id),
    );
    return new ListResponseDto(
      responses.filter((g) => !params.status || g.status === params.status),
    );
  }

  async findGoalById(
    requester: AuthenticatedUser,
    goalId: string,
  ): Promise<SavingsGoalResponseDto> {
    const responses = await this.withProgress(
      requester,
      await this.activeGoals(requester.id),
    );
    const goal = responses.find((g) => g.id === goalId);
    if (!goal) throw this.notFound(goalId);
    return goal;
  }

  async updateGoal(
    requester: AuthenticatedUser,
    goalId: string,
    dto: UpdateSavingsGoalDto,
  ): Promise<SavingsGoalResponseDto> {
    const goal = await this.ownedGoal(requester.id, goalId);
    if (dto.name !== undefined) goal.name = dto.name;
    if (dto.targetAmountCents !== undefined) {
      goal.targetAmountCents = String(dto.targetAmountCents);
    }
    if (dto.targetDate !== undefined) goal.targetDate = dto.targetDate;
    if (dto.priority !== undefined) goal.priority = dto.priority;
    if (dto.accountIds !== undefined) {
      goal.accounts = await this.ownedAccounts(requester.id, dto.accountIds);
    }
    await this.goalsRepository.save(goal);
    return this.findGoalById(requester, goalId);
  }

  async deleteGoal(requester: AuthenticatedUser, goalId: string) {
    const goal = await this.ownedGoal(requester.id, goalId);
    await this.goalsRepository.update({ id: goal.id }, { isActive: false });
  }

  async achieveGoal(requester: AuthenticatedUser, goalId: string) {
    return this.closeGoal(requester, goalId, SavingsGoalStatus.ACHIEVED);
  }

  async cancelGoal(requester: AuthenticatedUser, goalId: string) {
    return this.closeGoal(requester, goalId, SavingsGoalStatus.CANCELLED);
  }

  private async closeGoal(
    requester: AuthenticatedUser,
    goalId: string,
    status: SavingsGoalStatus,
  ): Promise<SavingsGoalResponseDto> {
    const goal = await this.ownedGoal(requester.id, goalId);
    if (goal.status !== SavingsGoalStatus.ACTIVE) {
      throw new AppBadRequestException(
        `Only ACTIVE goals can change status; this goal is ${goal.status}`,
      );
    }
    await this.goalsRepository.update(
      { id: goal.id },
      {
        status,
        cancelledAt: status === SavingsGoalStatus.CANCELLED ? new Date() : null,
      },
    );
    return this.findGoalById(requester, goalId);
  }

  /** Reparto y proyección de todas las metas del usuario: dependen unas de otras. */
  private async withProgress(
    requester: AuthenticatedUser,
    goals: SavingsGoalEntity[],
  ): Promise<SavingsGoalResponseDto[]> {
    const today = todayIn(requester.timeZone);
    const trends = await this.transactionsService.getTrends(requester, {
      ...closedMonthsWindow(today),
      groupBy: 'month',
    } as AnalyticsParamsDto);
    const monthlyRateCents = averageMonthlyNet(
      trends.data.map((row) => row.netAmountCents),
    );

    const accounts = new Map<string, number>();
    for (const goal of goals) {
      for (const account of goal.accounts) {
        if (account.isActive) {
          accounts.set(account.id, Number(account.currentBalanceCents));
        }
      }
    }
    const progress = computeGoalsProgress(
      goals.map((goal) => ({
        id: goal.id,
        targetAmountCents: Number(goal.targetAmountCents),
        targetDate: goal.targetDate,
        priority: goal.priority,
        createdAt: goal.createdAt,
        status: goal.status,
        accountIds: goal.accounts.map((a) => a.id),
      })),
      [...accounts].map(([id, balanceCents]) => ({ id, balanceCents })),
      monthlyRateCents,
      today,
    );

    return goals.map((goal) => {
      // Las cuentas inactivas no cuentan ni se muestran.
      goal.accounts = goal.accounts.filter((a) => a.isActive);
      return SavingsGoalResponseDto.fromEntity(
        goal,
        progress.get(goal.id)!,
        monthlyRateCents,
      );
    });
  }

  private activeGoals(userId: string): Promise<SavingsGoalEntity[]> {
    return this.goalsRepository.find({
      where: { userId, isActive: true },
      relations: { accounts: true },
      order: { priority: 'ASC', createdAt: 'ASC' },
    });
  }

  private async ownedGoal(
    userId: string,
    goalId: string,
  ): Promise<SavingsGoalEntity> {
    const goal = await this.goalsRepository.findOne({
      where: { id: goalId, userId, isActive: true },
      relations: { accounts: true },
    });
    if (!goal) throw this.notFound(goalId);
    return goal;
  }

  private async ownedAccounts(
    userId: string,
    accountIds: string[],
  ): Promise<AccountEntity[]> {
    const unique = [...new Set(accountIds)];
    const accounts = await this.accountsRepository.findBy({
      id: In(unique),
      userId,
      isActive: true,
    });
    if (accounts.length !== unique.length) {
      throw new AppNotFoundException(
        'One or more accounts were not found, do not belong to the user or are inactive',
      );
    }
    return accounts;
  }

  private notFound(goalId: string) {
    return new AppNotFoundException(
      `Savings goal not found with ID: ${goalId} or it does not belong to the user or is inactive`,
    );
  }
}
