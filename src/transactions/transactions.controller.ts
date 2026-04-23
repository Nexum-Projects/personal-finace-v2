import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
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
import { AnalyticsDateParamsDto } from './dto/analytics-date-params.dto';
import { AnalyticsParamsDto } from './dto/analytics-params.dto';
import { AnalyticsSummaryDto } from './dto/analytics-summary.dto';
import { CategoryBreakdownDto } from './dto/category-breakdown.dto';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { TransactionResponseDto } from './dto/transaction-response.dto';
import { TransactionSearchParamsDto } from './dto/transaction-search-params.dto';
import { TrendDataDto } from './dto/trend-data.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { TransactionsService } from './transactions.service';

@Controller('api/transactions')
@UseGuards(JwtAuthGuard)
@ApiTags('Transactions')
@ApiBearerAuth('bearerAuth')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  @ApiOperation({ summary: 'Crear transaccion' })
  @ApiDetailResponse(
    TransactionResponseDto,
    'Transaccion creada correctamente.',
    201,
  )
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async createTransaction(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() createTransactionDto: CreateTransactionDto,
  ) {
    const transaction = await this.transactionsService.createTransaction(
      requester,
      createTransactionDto,
    );
    return new DetailResponseDto(transaction);
  }

  @Get('analytics/summary')
  @ApiOperation({ summary: 'Resumen analitico de transacciones' })
  @ApiDetailResponse(AnalyticsSummaryDto, 'Resumen analitico calculado.')
  async getAnalyticsSummary(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() params: AnalyticsDateParamsDto,
  ) {
    const summary = await this.transactionsService.getAnalyticsSummary(
      requester,
      params,
    );
    return new DetailResponseDto(summary);
  }

  @Get('analytics/categories/expenses')
  @ApiOperation({ summary: 'Desglose de gastos por categoria' })
  @ApiListResponse(
    CategoryBreakdownDto,
    'Desglose de transacciones de gasto por categoria.',
  )
  getExpenseCategoryBreakdown(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() params: AnalyticsDateParamsDto,
  ) {
    return this.transactionsService.getExpenseCategoryBreakdown(
      requester,
      params,
    );
  }

  @Get('analytics/categories/income')
  @ApiOperation({ summary: 'Desglose de ingresos por categoria' })
  @ApiListResponse(
    CategoryBreakdownDto,
    'Desglose de transacciones de ingreso por categoria.',
  )
  getIncomeCategoryBreakdown(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() params: AnalyticsDateParamsDto,
  ) {
    return this.transactionsService.getIncomeCategoryBreakdown(
      requester,
      params,
    );
  }

  @Get('analytics/trends')
  @ApiOperation({ summary: 'Tendencias de transacciones' })
  @ApiListResponse(TrendDataDto, 'Serie temporal de ingresos y gastos.')
  getTrends(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() params: AnalyticsParamsDto,
  ) {
    return this.transactionsService.getTrends(requester, params);
  }

  @Get()
  @ApiOperation({ summary: 'Listar transacciones' })
  @ApiListOrPageResponse(
    TransactionResponseDto,
    'Listado de transacciones con o sin paginacion.',
  )
  @ApiUnauthorizedResponse({
    description: 'JWT invalido o ausente.',
    type: ErrorDto,
  })
  findManyTransactions(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() searchParams: TransactionSearchParamsDto,
  ) {
    return this.transactionsService.findManyTransactions(
      requester,
      searchParams,
    );
  }

  @Get(':transactionId')
  @ApiOperation({ summary: 'Obtener transaccion por ID' })
  @ApiDetailResponse(TransactionResponseDto, 'Transaccion encontrada.')
  @ApiNotFoundResponse({
    description: 'Transaccion no encontrada.',
    type: ErrorDto,
  })
  async getTransactionById(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('transactionId', new ParseUUIDPipe()) transactionId: string,
  ) {
    const transaction = await this.transactionsService.findTransactionById(
      requester,
      transactionId,
    );
    return new DetailResponseDto(transaction);
  }

  @Put(':transactionId')
  @ApiOperation({ summary: 'Actualizar transaccion' })
  @ApiDetailResponse(
    TransactionResponseDto,
    'Transaccion actualizada correctamente.',
  )
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async updateTransaction(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('transactionId', new ParseUUIDPipe()) transactionId: string,
    @Body() updateTransactionDto: UpdateTransactionDto,
  ) {
    const transaction = await this.transactionsService.updateTransaction(
      requester,
      transactionId,
      updateTransactionDto,
    );
    return new DetailResponseDto(transaction);
  }

  @Delete(':transactionId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Cancelar transaccion' })
  @ApiNoContent('Transaccion cancelada correctamente.')
  async cancelTransaction(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('transactionId', new ParseUUIDPipe()) transactionId: string,
  ) {
    await this.transactionsService.cancelTransaction(requester, transactionId);
  }
}
