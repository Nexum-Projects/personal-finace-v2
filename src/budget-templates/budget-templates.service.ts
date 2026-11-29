import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { todayIn } from '../accounts/credit-card.util';
import { CategoryType } from '../common/enums/category-type.enum';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import {
  BudgetTemplateEntity,
  BudgetTemplateItemEntity,
  CategoryEntity,
  MonthlyBudgetEntity,
  MonthlyPeriodEntity,
} from '../database/entities';
import { BudgetTemplateResponseDto } from './dto/budget-template-response.dto';
import {
  BudgetTemplateItemInputDto,
  SaveBudgetTemplateDto,
} from './dto/save-budget-template.dto';

const usable = (category: CategoryEntity) =>
  category.isActive && category.categoryType === CategoryType.EXPENSE;

@Injectable()
export class BudgetTemplatesService {
  private readonly logger = new Logger(BudgetTemplatesService.name);

  constructor(
    @InjectRepository(BudgetTemplateEntity)
    private readonly templatesRepository: Repository<BudgetTemplateEntity>,
    @InjectRepository(MonthlyPeriodEntity)
    private readonly periodsRepository: Repository<MonthlyPeriodEntity>,
    @InjectRepository(MonthlyBudgetEntity)
    private readonly budgetsRepository: Repository<MonthlyBudgetEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async getTemplate(
    requester: AuthenticatedUser,
  ): Promise<BudgetTemplateResponseDto> {
    const template = await this.findTemplate(requester.id);
    if (!template) {
      throw new AppNotFoundException('Budget template not found');
    }
    return BudgetTemplateResponseDto.fromEntity(template);
  }

  async saveTemplate(
    requester: AuthenticatedUser,
    dto: SaveBudgetTemplateDto,
  ): Promise<BudgetTemplateResponseDto> {
    const ids = dto.items.map((item) => item.categoryId);
    if (new Set(ids).size !== ids.length) {
      throw new AppBadRequestException(
        'Budget template has repeated categories',
      );
    }
    const categories = await this.dataSource
      .getRepository(CategoryEntity)
      .findBy({ id: In(ids), userId: requester.id, isActive: true });
    if (categories.length !== ids.length) {
      throw new AppNotFoundException(
        'Category not found, inactive or does not belong to the user',
      );
    }
    if (!categories.every(usable)) {
      throw new AppBadRequestException(
        'Budget templates require expense categories',
      );
    }
    return this.replaceTemplate(
      requester.id,
      dto.initialSavingCents ?? null,
      dto.items,
    );
  }

  /** «Guardar como plantilla»: reemplaza la plantilla con los presupuestos del periodo. */
  async saveFromPeriod(
    requester: AuthenticatedUser,
    monthlyPeriodId: string,
  ): Promise<BudgetTemplateResponseDto> {
    const period = await this.periodsRepository.findOneBy({
      id: monthlyPeriodId,
      userId: requester.id,
    });
    if (!period) {
      throw new AppNotFoundException(
        `Monthly period not found with ID: ${monthlyPeriodId} or it does not belong to the user`,
      );
    }
    const budgets = await this.budgetsRepository.find({
      where: { monthlyPeriodId, isActive: true },
      relations: { category: true },
    });
    const items = budgets
      .filter((budget) => usable(budget.category))
      .map((budget) => ({
        categoryId: budget.categoryId,
        budgetedCents: Number(budget.budgetedCents),
      }));
    if (items.length === 0) {
      throw new AppBadRequestException(
        'Monthly period has no active expense budgets',
      );
    }
    return this.replaceTemplate(
      requester.id,
      Number(period.initialSavingCents),
      items,
    );
  }

  async deleteTemplate(requester: AuthenticatedUser): Promise<void> {
    const result = await this.templatesRepository.delete({
      userId: requester.id,
    });
    if (!result.affected) {
      throw new AppNotFoundException('Budget template not found');
    }
  }

  /**
   * Crea el periodo del mes en curso (zona horaria del usuario) a partir de la
   * plantilla, si existe y el mes aún no tiene periodo, aunque esté desactivado.
   * Nunca falla: un error se registra y el listado sigue.
   */
  async ensureCurrentPeriod(requester: AuthenticatedUser): Promise<void> {
    try {
      const [year, month] = todayIn(requester.timeZone).split('-').map(Number);
      const exists = await this.periodsRepository.existsBy({
        userId: requester.id,
        year,
        month,
      });
      if (exists) return;
      const template = await this.findTemplate(requester.id);
      const items = template?.items.filter((item) => usable(item.category));
      if (!template || !items?.length) return;

      await this.dataSource.transaction(async (manager) => {
        const inserted = await manager
          .createQueryBuilder()
          .insert()
          .into(MonthlyPeriodEntity)
          .values({
            userId: requester.id,
            year,
            month,
            initialSavingCents: template.initialSavingCents ?? '0',
            isActive: true,
          })
          .orIgnore()
          .returning(['id'])
          .execute();
        const periodId = (inserted.raw as { id: string }[])[0]?.id;
        // Otra petición lo creó a la vez: ella pone los presupuestos.
        if (!periodId) return;
        await manager.getRepository(MonthlyBudgetEntity).insert(
          items.map((item) => ({
            monthlyPeriodId: periodId,
            categoryId: item.categoryId,
            budgetedCents: item.budgetedCents,
            isActive: true,
          })),
        );
      });
    } catch (error) {
      this.logger.error(
        `Could not create the current monthly period from the template for user ${requester.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private findTemplate(userId: string) {
    return this.templatesRepository.findOne({
      where: { userId },
      relations: { items: { category: true } },
    });
  }

  private async replaceTemplate(
    userId: string,
    initialSavingCents: number | null,
    items: BudgetTemplateItemInputDto[],
  ): Promise<BudgetTemplateResponseDto> {
    await this.dataSource.transaction(async (manager: EntityManager) => {
      const templates = manager.getRepository(BudgetTemplateEntity);
      await templates.upsert(
        {
          userId,
          initialSavingCents:
            initialSavingCents === null ? null : String(initialSavingCents),
        },
        ['userId'],
      );
      const { id } = await templates.findOneByOrFail({ userId });
      const itemsRepository = manager.getRepository(BudgetTemplateItemEntity);
      await itemsRepository.delete({ templateId: id });
      await itemsRepository.insert(
        items.map((item) => ({
          templateId: id,
          categoryId: item.categoryId,
          budgetedCents: String(item.budgetedCents),
        })),
      );
    });
    const template = await this.findTemplate(userId);
    return BudgetTemplateResponseDto.fromEntity(template!);
  }
}
