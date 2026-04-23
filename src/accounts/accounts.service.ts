import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { PageMetaDto } from '../common/responses/page-meta.dto';
import { PageResponseDto } from '../common/responses/page-response.dto';
import { validateAndNormalizeOrderBy } from '../common/utils/search.util';
import { AccountEntity, UserEntity } from '../database/entities';
import { AccountBalanceBreakdownDto } from './dto/account-balance-breakdown.dto';
import { AccountResponseDto } from './dto/account-response.dto';
import { AccountSearchParamsDto } from './dto/account-search-params.dto';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

@Injectable()
export class AccountsService {
  private readonly allowedOrderByFields = new Set([
    'created_at',
    'updated_at',
    'name',
    'account_type',
    'current_balance_cents',
  ]);

  private readonly orderByExpressions: Record<string, string> = {
    created_at: 'account.created_at',
    updated_at: 'account.updated_at',
    name: 'account.name',
    account_type: 'account.account_type::text',
    current_balance_cents: 'account.current_balance_cents',
  };

  constructor(
    @InjectRepository(AccountEntity)
    private readonly accountsRepository: Repository<AccountEntity>,
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async createAccount(
    requester: AuthenticatedUser,
    createAccountDto: CreateAccountDto,
  ): Promise<AccountResponseDto> {
    await this.ensureActiveUser(requester.id);

    const account = this.accountsRepository.create({
      name: createAccountDto.name,
      accountType: createAccountDto.accountType,
      initialBalanceCents: String(createAccountDto.initialBalanceCents),
      currentBalanceCents: String(createAccountDto.initialBalanceCents),
      userId: requester.id,
      isActive: true,
    });

    const saved = await this.accountsRepository.save(account);
    return AccountResponseDto.fromEntity(saved);
  }

  async findAccountById(
    requester: AuthenticatedUser,
    accountId: string,
  ): Promise<AccountResponseDto> {
    const account = await this.accountsRepository.findOneBy({
      id: accountId,
      userId: requester.id,
      isActive: true,
    });

    if (!account) {
      throw new AppNotFoundException(
        `Account not found with ID: ${accountId} or it does not belong to the user or is inactive`,
      );
    }

    return AccountResponseDto.fromEntity(account);
  }

  async findManyAccounts(
    requester: AuthenticatedUser,
    searchParams: AccountSearchParamsDto,
  ) {
    const searchTerm = searchParams.search?.trim() || null;
    const accountType = searchParams.accountType ?? null;
    const orderBy = validateAndNormalizeOrderBy(
      searchParams.orderBy,
      this.allowedOrderByFields,
    );
    const order = searchParams.order ?? 'ASC';

    const qb = this.accountsRepository.createQueryBuilder('account');

    qb.where('account.user_id = :userId', { userId: requester.id }).andWhere(
      'account.is_active = true',
    );

    if (searchTerm) {
      qb.andWhere(
        'unaccent(LOWER(account.name)) LIKE unaccent(LOWER(:searchPattern))',
        {
          searchPattern: `%${searchTerm}%`,
        },
      );
    }

    if (accountType) {
      qb.andWhere('account.account_type = :accountType', { accountType });
    }

    if (searchParams.startDate) {
      qb.andWhere('account.created_at::date >= :startDate', {
        startDate: searchParams.startDate,
      });
    }

    if (searchParams.endDate) {
      qb.andWhere('account.created_at::date <= :endDate', {
        endDate: searchParams.endDate,
      });
    }

    const orderExpression =
      (orderBy && this.orderByExpressions[orderBy]) ?? 'account.created_at';
    qb.orderBy(orderExpression, order).addOrderBy('account.created_at', 'DESC');

    if (!searchParams.pagination) {
      const accounts = await qb.getMany();
      return new ListResponseDto(
        accounts.map((account) => AccountResponseDto.fromEntity(account)),
      );
    }

    const [accounts, totalObjects] = await qb
      .skip((searchParams.page - 1) * searchParams.limit)
      .take(searchParams.limit)
      .getManyAndCount();

    return new PageResponseDto(
      accounts.map((account) => AccountResponseDto.fromEntity(account)),
      new PageMetaDto(searchParams.page, searchParams.limit, totalObjects),
    );
  }

  async updateAccount(
    requester: AuthenticatedUser,
    accountId: string,
    updateAccountDto: UpdateAccountDto,
  ): Promise<AccountResponseDto> {
    const account = await this.accountsRepository.findOneBy({
      id: accountId,
      userId: requester.id,
      isActive: true,
    });

    if (!account) {
      throw new AppNotFoundException(
        `Account not found with ID: ${accountId} or it does not belong to the user or is inactive`,
      );
    }

    if (updateAccountDto.name !== undefined) {
      account.name = updateAccountDto.name;
    }

    if (updateAccountDto.accountType !== undefined) {
      account.accountType = updateAccountDto.accountType;
    }

    const saved = await this.accountsRepository.save(account);
    return AccountResponseDto.fromEntity(saved);
  }

  async deactivateAccount(
    requester: AuthenticatedUser,
    accountId: string,
  ): Promise<void> {
    const account = await this.accountsRepository.findOneBy({
      id: accountId,
      userId: requester.id,
      isActive: true,
    });

    if (!account) {
      throw new AppNotFoundException(
        `Account not found with ID: ${accountId} or it does not belong to the user or is inactive`,
      );
    }

    account.isActive = false;
    await this.accountsRepository.save(account);
  }

  async getAccountBalanceBreakdown(
    requester: AuthenticatedUser,
  ): Promise<ListResponseDto<AccountBalanceBreakdownDto>> {
    const accounts = await this.accountsRepository.find({
      where: {
        userId: requester.id,
        isActive: true,
      },
      order: {
        currentBalanceCents: 'DESC',
      },
    });

    const totalBalance = accounts.reduce(
      (sum, account) => sum + Number(account.currentBalanceCents),
      0,
    );

    return new ListResponseDto(
      accounts.map((account) => ({
        accountId: account.id,
        accountName: account.name,
        accountType: account.accountType,
        balanceCents: Number(account.currentBalanceCents),
        percentage:
          totalBalance > 0
            ? Number(
                (
                  (Number(account.currentBalanceCents) / totalBalance) *
                  100
                ).toFixed(2),
              )
            : 0,
      })),
    );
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
}
