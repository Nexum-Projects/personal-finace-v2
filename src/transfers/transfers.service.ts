import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { InsufficientFundsException } from '../common/exceptions/insufficient-funds.exception';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { PageMetaDto } from '../common/responses/page-meta.dto';
import { PageResponseDto } from '../common/responses/page-response.dto';
import { validateAndNormalizeOrderBy } from '../common/utils/search.util';
import { AccountEntity, TransferEntity, UserEntity } from '../database/entities';
import { spendableCents } from '../accounts/credit-card.util';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { TransferResponseDto } from './dto/transfer-response.dto';
import { TransferSearchParamsDto } from './dto/transfer-search-params.dto';
import { UpdateTransferDto } from './dto/update-transfer.dto';

@Injectable()
export class TransfersService {
  private readonly allowedOrderByFields = new Set([
    'created_at',
    'updated_at',
    'transfer_date',
    'amount_cents',
    'description',
  ]);

  private readonly orderByExpressions: Record<string, string> = {
    created_at: 'transfer.createdAt',
    updated_at: 'transfer.updatedAt',
    transfer_date: 'transfer.transferDate',
    amount_cents: 'transfer.amountCents',
    description: 'transfer.description',
  };

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(TransferEntity)
    private readonly transfersRepository: Repository<TransferEntity>,
    @InjectRepository(AccountEntity)
    private readonly accountsRepository: Repository<AccountEntity>,
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async createTransfer(
    requester: AuthenticatedUser,
    createTransferDto: CreateTransferDto,
  ): Promise<TransferResponseDto> {
    if (createTransferDto.fromAccountId === createTransferDto.toAccountId) {
      throw new AppBadRequestException(
        'From account and to account cannot be the same',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const accountRepository = manager.getRepository(AccountEntity);
      const transferRepository = manager.getRepository(TransferEntity);
      const userRepository = manager.getRepository(UserEntity);

      const fromAccount = await accountRepository.findOneBy({
        id: createTransferDto.fromAccountId,
        userId: requester.id,
        isActive: true,
      });

      if (!fromAccount) {
        throw new AppNotFoundException(
          `From account not found with ID: ${createTransferDto.fromAccountId} or it does not belong to the user or is inactive`,
        );
      }

      const toAccount = await accountRepository.findOneBy({
        id: createTransferDto.toAccountId,
        userId: requester.id,
        isActive: true,
      });

      if (!toAccount) {
        throw new AppNotFoundException(
          `To account not found with ID: ${createTransferDto.toAccountId} or it does not belong to the user or is inactive`,
        );
      }

      const amountCents = createTransferDto.amountCents;
      const fromSpendable = spendableCents(fromAccount);
      if (amountCents > fromSpendable) {
        throw new InsufficientFundsException(fromSpendable, amountCents);
      }

      const user = await userRepository.findOneBy({ id: requester.id });
      if (!user) {
        throw new AppNotFoundException(`User not found with ID: ${requester.id}`);
      }

      const transfer = transferRepository.create({
        amountCents: String(amountCents),
        description: createTransferDto.description,
        transferDate: createTransferDto.transferDate,
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        userId: user.id,
        isActive: true,
      });

      const saved = await transferRepository.save(transfer);
      await this.updateAccountBalances(
        accountRepository,
        fromAccount,
        toAccount,
        amountCents,
        true,
      );

      saved.fromAccount = fromAccount;
      saved.toAccount = toAccount;
      return TransferResponseDto.fromEntity(saved);
    });
  }

  async findTransferById(
    requester: AuthenticatedUser,
    transferId: string,
  ): Promise<TransferResponseDto> {
    const transfer = await this.findOwnedTransfer(transferId, requester.id, true);
    return TransferResponseDto.fromEntity(transfer);
  }

  async findManyTransfers(
    requester: AuthenticatedUser,
    searchParams: TransferSearchParamsDto,
  ) {
    const searchTerm = searchParams.search?.trim() || null;
    const orderBy = validateAndNormalizeOrderBy(
      searchParams.orderBy,
      this.allowedOrderByFields,
    );
    const order = searchParams.order ?? 'ASC';

    const qb = this.transfersRepository
      .createQueryBuilder('transfer')
      .leftJoinAndSelect('transfer.fromAccount', 'fromAccount')
      .leftJoinAndSelect('transfer.toAccount', 'toAccount');

    qb.where('transfer.user_id = :userId', { userId: requester.id })
      .andWhere('transfer.is_active = true')
      .andWhere('fromAccount.is_active = true')
      .andWhere('toAccount.is_active = true');

    if (searchTerm) {
      qb.andWhere(
        new Brackets((searchBuilder) => {
          searchBuilder
            .where(
              "unaccent(LOWER(transfer.description)) LIKE unaccent(LOWER(:searchPattern))",
              { searchPattern: `%${searchTerm}%` },
            )
            .orWhere(
              "unaccent(LOWER(fromAccount.name)) LIKE unaccent(LOWER(:searchPattern))",
              { searchPattern: `%${searchTerm}%` },
            )
            .orWhere(
              "unaccent(LOWER(toAccount.name)) LIKE unaccent(LOWER(:searchPattern))",
              { searchPattern: `%${searchTerm}%` },
            );
        }),
      );
    }

    if (searchParams.accountType) {
      qb.andWhere(
        new Brackets((typeBuilder) => {
          typeBuilder
            .where('fromAccount.account_type = :accountType', {
              accountType: searchParams.accountType,
            })
            .orWhere('toAccount.account_type = :accountType', {
              accountType: searchParams.accountType,
            });
        }),
      );
    }

    if (searchParams.startDate) {
      qb.andWhere('transfer.transfer_date >= :startDate', {
        startDate: searchParams.startDate,
      });
    }

    if (searchParams.endDate) {
      qb.andWhere('transfer.transfer_date <= :endDate', {
        endDate: searchParams.endDate,
      });
    }

    if (searchParams.fromAccountId) {
      qb.andWhere('transfer.from_account_id = :fromAccountId', {
        fromAccountId: searchParams.fromAccountId,
      });
    }

    if (searchParams.toAccountId) {
      qb.andWhere('transfer.to_account_id = :toAccountId', {
        toAccountId: searchParams.toAccountId,
      });
    }

    const orderExpression =
      (orderBy && this.orderByExpressions[orderBy]) ?? 'transfer.createdAt';
    qb.orderBy(orderExpression, order).addOrderBy('transfer.createdAt', 'DESC');

    if (!searchParams.pagination) {
      const transfers = await qb.getMany();
      return new ListResponseDto(
        transfers.map((transfer) => TransferResponseDto.fromEntity(transfer)),
      );
    }

    const [transfers, totalObjects] = await qb
      .skip((searchParams.page - 1) * searchParams.limit)
      .take(searchParams.limit)
      .getManyAndCount();

    return new PageResponseDto(
      transfers.map((transfer) => TransferResponseDto.fromEntity(transfer)),
      new PageMetaDto(searchParams.page, searchParams.limit, totalObjects),
    );
  }

  async updateTransfer(
    requester: AuthenticatedUser,
    transferId: string,
    updateTransferDto: UpdateTransferDto,
  ): Promise<TransferResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const transferRepository = manager.getRepository(TransferEntity);
      const accountRepository = manager.getRepository(AccountEntity);

      const transfer = await transferRepository.findOne({
        where: {
          id: transferId,
          userId: requester.id,
          isActive: true,
        },
        relations: {
          fromAccount: true,
          toAccount: true,
        },
      });

      if (!transfer) {
        throw new AppNotFoundException(
          `Transfer not found with ID: ${transferId} or it does not belong to the user or is inactive`,
        );
      }

      const oldAmountCents = Number(transfer.amountCents);
      const newAmountCents = updateTransferDto.amountCents;

      if (newAmountCents !== undefined) {
        const originalFromSpendable =
          spendableCents(transfer.fromAccount) + oldAmountCents;

        if (newAmountCents > originalFromSpendable) {
          throw new InsufficientFundsException(
            originalFromSpendable,
            newAmountCents,
          );
        }

        transfer.amountCents = String(newAmountCents);
      }

      if (updateTransferDto.description !== undefined) {
        transfer.description = updateTransferDto.description;
      }

      const saved = await transferRepository.save(transfer);

      if (
        newAmountCents !== undefined &&
        oldAmountCents !== newAmountCents
      ) {
        await this.updateAccountBalances(
          accountRepository,
          transfer.fromAccount,
          transfer.toAccount,
          oldAmountCents,
          false,
        );
        await this.updateAccountBalances(
          accountRepository,
          transfer.fromAccount,
          transfer.toAccount,
          newAmountCents,
          true,
        );
      }

      saved.fromAccount = transfer.fromAccount;
      saved.toAccount = transfer.toAccount;
      return TransferResponseDto.fromEntity(saved);
    });
  }

  async cancelTransfer(
    requester: AuthenticatedUser,
    transferId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const transferRepository = manager.getRepository(TransferEntity);
      const accountRepository = manager.getRepository(AccountEntity);

      const transfer = await transferRepository.findOne({
        where: {
          id: transferId,
          userId: requester.id,
          isActive: true,
        },
        relations: {
          fromAccount: true,
          toAccount: true,
        },
      });

      if (!transfer) {
        throw new AppNotFoundException(
          `Transfer not found with ID: ${transferId} or it does not belong to the user or is inactive`,
        );
      }

      await this.updateAccountBalances(
        accountRepository,
        transfer.fromAccount,
        transfer.toAccount,
        Number(transfer.amountCents),
        false,
      );

      transfer.isActive = false;
      await transferRepository.save(transfer);
    });
  }

  private async findOwnedTransfer(
    transferId: string,
    userId: string,
    isActive: boolean,
  ): Promise<TransferEntity> {
    const transfer = await this.transfersRepository.findOne({
      where: {
        id: transferId,
        userId,
        isActive,
      },
      relations: {
        fromAccount: true,
        toAccount: true,
      },
    });

    if (!transfer) {
      throw new AppNotFoundException(
        `Transfer not found with ID: ${transferId} or it does not belong to the user or is inactive`,
      );
    }

    return transfer;
  }

  private async updateAccountBalances(
    accountRepository: Repository<AccountEntity>,
    fromAccount: AccountEntity,
    toAccount: AccountEntity,
    amountCents: number,
    isAdd: boolean,
  ): Promise<void> {
    const fromBalance = Number(fromAccount.currentBalanceCents);
    const toBalance = Number(toAccount.currentBalanceCents);

    fromAccount.currentBalanceCents = String(
      isAdd ? fromBalance - amountCents : fromBalance + amountCents,
    );
    toAccount.currentBalanceCents = String(
      isAdd ? toBalance + amountCents : toBalance - amountCents,
    );

    await accountRepository.save(fromAccount);
    await accountRepository.save(toAccount);
  }
}
