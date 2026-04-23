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
import { CreateMonthlyPeriodDto } from './dto/create-monthly-period.dto';
import { MonthlyPeriodAnalyticsDto } from './dto/monthly-period-analytics.dto';
import { MonthlyPeriodAnalyticsParamsDto } from './dto/monthly-period-analytics-params.dto';
import { MonthlyPeriodResponseDto } from './dto/monthly-period-response.dto';
import { MonthlyPeriodSearchParamsDto } from './dto/monthly-period-search-params.dto';
import { UpdateMonthlyPeriodDto } from './dto/update-monthly-period.dto';
import { MonthlyPeriodsService } from './monthly-periods.service';

@Controller('api/monthly-periods')
@UseGuards(JwtAuthGuard)
@ApiTags('Monthly Periods')
@ApiBearerAuth('bearerAuth')
export class MonthlyPeriodsController {
  constructor(private readonly monthlyPeriodsService: MonthlyPeriodsService) {}

  @Post()
  @ApiOperation({ summary: 'Crear periodo mensual' })
  @ApiDetailResponse(
    MonthlyPeriodResponseDto,
    'Periodo mensual creado correctamente.',
    201,
  )
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async createMonthlyPeriod(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() createMonthlyPeriodDto: CreateMonthlyPeriodDto,
  ) {
    const monthlyPeriod = await this.monthlyPeriodsService.createMonthlyPeriod(
      requester,
      createMonthlyPeriodDto,
    );
    return new DetailResponseDto(monthlyPeriod);
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Analitica de periodos mensuales' })
  @ApiListResponse(
    MonthlyPeriodAnalyticsDto,
    'Analitica historica de periodos mensuales.',
  )
  getMonthlyPeriodAnalytics(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() params: MonthlyPeriodAnalyticsParamsDto,
  ) {
    return this.monthlyPeriodsService.getMonthlyPeriodAnalytics(
      requester,
      params,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Listar periodos mensuales' })
  @ApiListOrPageResponse(
    MonthlyPeriodResponseDto,
    'Listado de periodos mensuales con o sin paginacion.',
  )
  @ApiUnauthorizedResponse({ description: 'JWT invalido o ausente.', type: ErrorDto })
  findManyMonthlyPeriods(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() searchParams: MonthlyPeriodSearchParamsDto,
  ) {
    return this.monthlyPeriodsService.findManyMonthlyPeriods(
      requester,
      searchParams,
    );
  }

  @Get(':monthlyPeriodId')
  @ApiOperation({ summary: 'Obtener periodo mensual por ID' })
  @ApiDetailResponse(MonthlyPeriodResponseDto, 'Periodo mensual encontrado.')
  @ApiNotFoundResponse({ description: 'Periodo mensual no encontrado.', type: ErrorDto })
  async getMonthlyPeriodById(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyPeriodId', new ParseUUIDPipe()) monthlyPeriodId: string,
  ) {
    const monthlyPeriod = await this.monthlyPeriodsService.findMonthlyPeriodById(
      requester,
      monthlyPeriodId,
    );
    return new DetailResponseDto(monthlyPeriod);
  }

  @Put(':monthlyPeriodId')
  @ApiOperation({ summary: 'Actualizar periodo mensual' })
  @ApiDetailResponse(
    MonthlyPeriodResponseDto,
    'Periodo mensual actualizado correctamente.',
  )
  async updateMonthlyPeriod(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyPeriodId', new ParseUUIDPipe()) monthlyPeriodId: string,
    @Body() updateMonthlyPeriodDto: UpdateMonthlyPeriodDto,
  ) {
    const monthlyPeriod = await this.monthlyPeriodsService.updateMonthlyPeriod(
      requester,
      monthlyPeriodId,
      updateMonthlyPeriodDto,
    );
    return new DetailResponseDto(monthlyPeriod);
  }

  @Delete(':monthlyPeriodId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Desactivar periodo mensual' })
  @ApiNoContent('Periodo mensual desactivado correctamente.')
  async deactivateMonthlyPeriod(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyPeriodId', new ParseUUIDPipe()) monthlyPeriodId: string,
  ) {
    await this.monthlyPeriodsService.deactivateMonthlyPeriod(
      requester,
      monthlyPeriodId,
    );
  }

  @Patch(':monthlyPeriodId/reactivate')
  @ApiOperation({ summary: 'Reactivar periodo mensual' })
  @ApiDetailResponse(
    MonthlyPeriodResponseDto,
    'Periodo mensual reactivado correctamente.',
  )
  async reactivateMonthlyPeriod(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyPeriodId', new ParseUUIDPipe()) monthlyPeriodId: string,
  ) {
    const monthlyPeriod = await this.monthlyPeriodsService.reactivateMonthlyPeriod(
      requester,
      monthlyPeriodId,
    );
    return new DetailResponseDto(monthlyPeriod);
  }
}
