import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorDto } from '../common/dto/error.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { DetailResponseDto } from '../common/responses/detail-response.dto';
import {
  ApiDetailResponse,
  ApiListOrPageResponse,
  ApiListResponse,
  ApiNoContent,
} from '../common/swagger/api-response.decorators';
import { CreateMonthlyBudgetDto } from './dto/create-monthly-budget.dto';
import { MonthlyBudgetAnalyticsDto } from './dto/monthly-budget-analytics.dto';
import { MonthlyBudgetResponseDto } from './dto/monthly-budget-response.dto';
import { MonthlyBudgetSearchParamsDto } from './dto/monthly-budget-search-params.dto';
import { UpdateMonthlyBudgetDto } from './dto/update-monthly-budget.dto';
import { MonthlyBudgetsService } from './monthly-budgets.service';

@Controller('api/monthly-budgets')
@UseGuards(JwtAuthGuard)
@ApiTags('Monthly Budgets')
@ApiBearerAuth('bearerAuth')
export class MonthlyBudgetsController {
  constructor(private readonly monthlyBudgetsService: MonthlyBudgetsService) {}

  @Post()
  @ApiOperation({
    summary: 'Crear presupuesto mensual para una categoría de gasto',
  })
  @ApiDetailResponse(
    MonthlyBudgetResponseDto,
    'Presupuesto mensual creado correctamente.',
    201,
  )
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async createMonthlyBudget(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() createMonthlyBudgetDto: CreateMonthlyBudgetDto,
  ) {
    const monthlyBudget = await this.monthlyBudgetsService.createMonthlyBudget(
      requester,
      createMonthlyBudgetDto,
    );
    return new DetailResponseDto(monthlyBudget);
  }

  @Get('analytics/monthly-period/:monthlyPeriodId')
  @ApiOperation({ summary: 'Analitica de presupuestos por periodo mensual' })
  @ApiListResponse(
    MonthlyBudgetAnalyticsDto,
    'Analítica de presupuestos activos de gasto por categoría.',
  )
  getMonthlyBudgetAnalytics(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyPeriodId', new ParseUUIDPipe()) monthlyPeriodId: string,
  ) {
    return this.monthlyBudgetsService.getMonthlyBudgetAnalytics(
      requester,
      monthlyPeriodId,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Listar presupuestos mensuales' })
  @ApiListOrPageResponse(
    MonthlyBudgetResponseDto,
    'Listado de presupuestos con o sin paginacion.',
  )
  @ApiUnauthorizedResponse({ description: 'JWT invalido o ausente.', type: ErrorDto })
  findManyMonthlyBudgets(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() searchParams: MonthlyBudgetSearchParamsDto,
  ) {
    return this.monthlyBudgetsService.findManyMonthlyBudgets(
      requester,
      searchParams,
    );
  }

  @Get(':monthlyBudgetId')
  @ApiOperation({ summary: 'Obtener presupuesto mensual por ID' })
  @ApiDetailResponse(MonthlyBudgetResponseDto, 'Presupuesto mensual encontrado.')
  @ApiNotFoundResponse({ description: 'Presupuesto mensual no encontrado.', type: ErrorDto })
  async getMonthlyBudgetById(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyBudgetId', new ParseUUIDPipe()) monthlyBudgetId: string,
  ) {
    const monthlyBudget = await this.monthlyBudgetsService.findMonthlyBudgetById(
      requester,
      monthlyBudgetId,
    );
    return new DetailResponseDto(monthlyBudget);
  }

  @Put(':monthlyBudgetId')
  @ApiOperation({ summary: 'Actualizar presupuesto mensual de gasto' })
  @ApiDetailResponse(
    MonthlyBudgetResponseDto,
    'Presupuesto mensual actualizado correctamente.',
  )
  async updateMonthlyBudget(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyBudgetId', new ParseUUIDPipe()) monthlyBudgetId: string,
    @Body() updateMonthlyBudgetDto: UpdateMonthlyBudgetDto,
  ) {
    const monthlyBudget = await this.monthlyBudgetsService.updateMonthlyBudget(
      requester,
      monthlyBudgetId,
      updateMonthlyBudgetDto,
    );
    return new DetailResponseDto(monthlyBudget);
  }

  @Delete(':monthlyBudgetId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Desactivar presupuesto mensual' })
  @ApiNoContent('Presupuesto mensual desactivado correctamente.')
  async deactivateMonthlyBudget(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyBudgetId', new ParseUUIDPipe()) monthlyBudgetId: string,
  ) {
    await this.monthlyBudgetsService.deactivateMonthlyBudget(
      requester,
      monthlyBudgetId,
    );
  }

  @Patch(':monthlyBudgetId/reactivate')
  @ApiOperation({ summary: 'Reactivar presupuesto mensual' })
  @ApiDetailResponse(
    MonthlyBudgetResponseDto,
    'Presupuesto mensual reactivado correctamente.',
  )
  async reactivateMonthlyBudget(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyBudgetId', new ParseUUIDPipe()) monthlyBudgetId: string,
  ) {
    const monthlyBudget = await this.monthlyBudgetsService.reactivateMonthlyBudget(
      requester,
      monthlyBudgetId,
    );
    return new DetailResponseDto(monthlyBudget);
  }
}
