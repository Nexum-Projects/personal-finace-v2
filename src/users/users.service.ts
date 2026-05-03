import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { PageMetaDto } from '../common/responses/page-meta.dto';
import { PageResponseDto } from '../common/responses/page-response.dto';
import { validateAndNormalizeOrderBy } from '../common/utils/search.util';
import { Role } from '../common/enums/role.enum';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { UserEntity } from '../database/entities';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { UserSearchParamsDto } from './dto/user-search-params.dto';

@Injectable()
export class UsersService {
  private readonly allowedOrderByFields = new Set([
    'created_at',
    'updated_at',
    'username',
    'email',
    'role',
    'is_active',
  ]);

  private readonly orderByExpressions: Record<string, string> = {
    created_at: 'user.created_at',
    updated_at: 'user.updated_at',
    username: 'user.username',
    email: 'user.email',
    role: 'user.role::text',
    is_active: 'user.is_active',
  };

  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async findManyUsers(
    requester: AuthenticatedUser,
    searchParams: UserSearchParamsDto,
  ) {
    const requesterEntity = await this.getActiveRequester(requester.id);
    const isAdmin = this.isAdmin(requesterEntity.role);

    if (!isAdmin) {
      return this.buildRestrictedUserList(requesterEntity, searchParams);
    }

    const searchTerm = searchParams.search?.trim() || null;
    const orderBy = validateAndNormalizeOrderBy(
      searchParams.orderBy,
      this.allowedOrderByFields,
    );
    const order = searchParams.order ?? 'ASC';

    const qb = this.usersRepository.createQueryBuilder('user');

    if (searchTerm) {
      qb.where(
        new Brackets((subQb) => {
          subQb
            .where(
              "unaccent(LOWER(user.username)) LIKE unaccent(LOWER(:searchPattern))",
              {
                searchPattern: `%${searchTerm}%`,
              },
            )
            .orWhere(
              "unaccent(LOWER(user.email)) LIKE unaccent(LOWER(:searchPattern))",
              {
                searchPattern: `%${searchTerm}%`,
              },
            );
        }),
      );
    }

    const orderExpression =
      (orderBy && this.orderByExpressions[orderBy]) ?? 'user.created_at';
    qb.orderBy(orderExpression, order).addOrderBy('user.created_at', 'DESC');

    if (!searchParams.pagination) {
      const users = await qb.getMany();
      return new ListResponseDto(users.map(UserResponseDto.fromEntity));
    }

    const [users, totalObjects] = await qb
      .skip((searchParams.page - 1) * searchParams.limit)
      .take(searchParams.limit)
      .getManyAndCount();

    return new PageResponseDto(
      users.map(UserResponseDto.fromEntity),
      new PageMetaDto(searchParams.page, searchParams.limit, totalObjects),
    );
  }

  async findUserById(
    requester: AuthenticatedUser,
    targetUserId: string,
  ): Promise<UserResponseDto> {
    const requesterEntity = await this.getActiveRequester(requester.id);
    const isAdmin = this.isAdmin(requesterEntity.role);

    if (!isAdmin && requesterEntity.id !== targetUserId) {
      throw new AppNotFoundException(`User not found with ID: ${targetUserId}`);
    }

    const target = isAdmin
      ? await this.usersRepository.findOneBy({ id: targetUserId })
      : requesterEntity;

    if (!target) {
      throw new AppNotFoundException(`User not found with ID: ${targetUserId}`);
    }

    return UserResponseDto.fromEntity(target);
  }

  async findUserByEmail(
    requester: AuthenticatedUser,
    email: string,
  ): Promise<UserResponseDto> {
    const requesterEntity = await this.getActiveRequester(requester.id);
    const isAdmin = this.isAdmin(requesterEntity.role);

    if (!isAdmin) {
      if (!email || requesterEntity.email.toLowerCase() !== email.toLowerCase()) {
        throw new AppNotFoundException(`User not found with email: ${email}`);
      }
      return UserResponseDto.fromEntity(requesterEntity);
    }

    const target = await this.usersRepository.findOne({
      where: {
        email,
      },
    });

    if (!target) {
      throw new AppNotFoundException(`User not found with email: ${email}`);
    }

    return UserResponseDto.fromEntity(target);
  }

  async update(
    requester: AuthenticatedUser,
    dto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    const user = await this.getActiveRequester(requester.id);
    const newUsername = dto.username?.trim();

    if (newUsername !== undefined && newUsername === '') {
      throw new Error('Username is required');
    }

    let changed = false;

    if (newUsername && newUsername !== user.username) {
      const existing = await this.usersRepository.findOneBy({
        username: newUsername,
      });

      if (existing && existing.id !== user.id) {
        throw new Error(`Username already exists: ${newUsername}`);
      }

      user.username = newUsername;
      changed = true;
    }

    if (dto.preferredCurrency) {
      user.preferredCurrency = dto.preferredCurrency;
      changed = true;
    }

    if (dto.timeZone) {
      user.timeZone = dto.timeZone;
      changed = true;
    }

    if (dto.preferredLanguage) {
      user.preferredLanguage = dto.preferredLanguage;
      changed = true;
    }

    if (!changed) {
      return UserResponseDto.fromEntity(user);
    }

    const saved = await this.usersRepository.save(user);
    return UserResponseDto.fromEntity(saved);
  }

  async setUserActiveStatus(
    requester: AuthenticatedUser,
    targetUserId: string,
    isActive: boolean,
  ): Promise<UserResponseDto> {
    if (requester.id === targetUserId && !isActive) {
      throw new AppBadRequestException(
        'Cannot deactivate your own account',
      );
    }

    const target = await this.usersRepository.findOneBy({ id: targetUserId });
    if (!target) {
      throw new AppNotFoundException(`User not found with ID: ${targetUserId}`);
    }

    if (target.isActive === isActive) {
      return UserResponseDto.fromEntity(target);
    }

    target.isActive = isActive;
    const saved = await this.usersRepository.save(target);
    return UserResponseDto.fromEntity(saved);
  }

  private async getActiveRequester(userId: string): Promise<UserEntity> {
    const user = await this.usersRepository.findOneBy({ id: userId });
    if (!user) {
      throw new AppNotFoundException(`User not found with ID: ${userId}`);
    }
    if (!user.isActive) {
      throw new Error('User account is not active');
    }
    return user;
  }

  private buildRestrictedUserList(
    requester: UserEntity,
    searchParams: UserSearchParamsDto,
  ) {
    const searchTerm = searchParams.search?.trim().toLowerCase() || null;
    const matches =
      !searchTerm ||
      requester.username.toLowerCase().includes(searchTerm) ||
      requester.email.toLowerCase().includes(searchTerm);

    const data = matches ? [UserResponseDto.fromEntity(requester)] : [];

    if (!searchParams.pagination) {
      return new ListResponseDto(data);
    }

    const pageData = matches && searchParams.page === 1 ? data : [];
    return new PageResponseDto(
      pageData,
      new PageMetaDto(searchParams.page, searchParams.limit, matches ? 1 : 0),
    );
  }

  private isAdmin(role: Role): boolean {
    return role === Role.ADMIN || role === Role.SYSADMIN;
  }
}
