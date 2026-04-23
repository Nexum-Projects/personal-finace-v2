import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { PageMetaDto } from '../common/responses/page-meta.dto';
import { PageResponseDto } from '../common/responses/page-response.dto';
import { validateAndNormalizeOrderBy } from '../common/utils/search.util';
import { CategoryEntity, UserEntity } from '../database/entities';
import { CategoryResponseDto } from './dto/category-response.dto';
import { CategorySearchParamsDto } from './dto/category-search-params.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  private readonly allowedOrderByFields = new Set([
    'created_at',
    'updated_at',
    'name',
    'category_type',
  ]);

  private readonly orderByExpressions: Record<string, string> = {
    created_at: 'category.created_at',
    updated_at: 'category.updated_at',
    name: 'category.name',
    category_type: 'category.category_type::text',
  };

  constructor(
    @InjectRepository(CategoryEntity)
    private readonly categoriesRepository: Repository<CategoryEntity>,
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async createCategory(
    requester: AuthenticatedUser,
    createCategoryDto: CreateCategoryDto,
  ): Promise<CategoryResponseDto> {
    await this.ensureActiveUser(requester.id);

    const category = this.categoriesRepository.create({
      name: createCategoryDto.name,
      categoryType: createCategoryDto.categoryType,
      userId: requester.id,
      isActive: true,
    });

    const saved = await this.categoriesRepository.save(category);
    return CategoryResponseDto.fromEntity(saved);
  }

  async findCategoryById(
    requester: AuthenticatedUser,
    categoryId: string,
  ): Promise<CategoryResponseDto> {
    const category = await this.categoriesRepository.findOneBy({
      id: categoryId,
      userId: requester.id,
      isActive: true,
    });

    if (!category) {
      throw new AppNotFoundException(
        `Category not found with ID: ${categoryId} or it does not belong to the user or is inactive`,
      );
    }

    return CategoryResponseDto.fromEntity(category);
  }

  async findManyCategories(
    requester: AuthenticatedUser,
    searchParams: CategorySearchParamsDto,
  ) {
    const searchTerm = searchParams.search?.trim() || null;
    const orderBy = validateAndNormalizeOrderBy(
      searchParams.orderBy,
      this.allowedOrderByFields,
    );
    const order = searchParams.order ?? 'ASC';

    const qb = this.categoriesRepository.createQueryBuilder('category');
    qb.where('category.user_id = :userId', { userId: requester.id }).andWhere(
      'category.is_active = true',
    );

    if (searchTerm) {
      qb.andWhere(
        'unaccent(LOWER(category.name)) LIKE unaccent(LOWER(:searchPattern))',
        {
          searchPattern: `%${searchTerm}%`,
        },
      );
    }

    if (searchParams.categoryType) {
      qb.andWhere('category.category_type = :categoryType', {
        categoryType: searchParams.categoryType,
      });
    }

    if (searchParams.startDate) {
      qb.andWhere('category.created_at::date >= :startDate', {
        startDate: searchParams.startDate,
      });
    }

    if (searchParams.endDate) {
      qb.andWhere('category.created_at::date <= :endDate', {
        endDate: searchParams.endDate,
      });
    }

    const orderExpression =
      (orderBy && this.orderByExpressions[orderBy]) ?? 'category.created_at';
    qb.orderBy(orderExpression, order).addOrderBy(
      'category.created_at',
      'DESC',
    );

    if (!searchParams.pagination) {
      const categories = await qb.getMany();
      return new ListResponseDto(
        categories.map((category) => CategoryResponseDto.fromEntity(category)),
      );
    }

    const [categories, totalObjects] = await qb
      .skip((searchParams.page - 1) * searchParams.limit)
      .take(searchParams.limit)
      .getManyAndCount();

    return new PageResponseDto(
      categories.map((category) => CategoryResponseDto.fromEntity(category)),
      new PageMetaDto(searchParams.page, searchParams.limit, totalObjects),
    );
  }

  async updateCategory(
    requester: AuthenticatedUser,
    categoryId: string,
    updateCategoryDto: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    const category = await this.categoriesRepository.findOneBy({
      id: categoryId,
      userId: requester.id,
      isActive: true,
    });

    if (!category) {
      throw new AppNotFoundException(
        `Category not found with ID: ${categoryId} or it does not belong to the user or is inactive`,
      );
    }

    if (updateCategoryDto.name !== undefined) {
      category.name = updateCategoryDto.name;
    }

    if (updateCategoryDto.categoryType !== undefined) {
      category.categoryType = updateCategoryDto.categoryType;
    }

    const saved = await this.categoriesRepository.save(category);
    return CategoryResponseDto.fromEntity(saved);
  }

  async deactivateCategory(
    requester: AuthenticatedUser,
    categoryId: string,
  ): Promise<void> {
    const category = await this.categoriesRepository.findOneBy({
      id: categoryId,
      userId: requester.id,
      isActive: true,
    });

    if (!category) {
      throw new AppNotFoundException(
        `Category not found with ID: ${categoryId} or it does not belong to the user or is inactive`,
      );
    }

    category.isActive = false;
    await this.categoriesRepository.save(category);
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
