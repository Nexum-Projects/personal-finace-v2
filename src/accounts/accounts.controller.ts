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
import { AccountsService } from './accounts.service';
import { AccountBalanceBreakdownDto } from './dto/account-balance-breakdown.dto';
import { AccountResponseDto } from './dto/account-response.dto';
import { AccountSearchParamsDto } from './dto/account-search-params.dto';
import { CreditCardSummaryDto } from './dto/credit-card-summary.dto';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

@Controller('api/accounts')
@UseGuards(JwtAuthGuard)
@ApiTags('Accounts')
@ApiBearerAuth('bearerAuth')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Post()
  @ApiOperation({ summary: 'Crear cuenta' })
  @ApiDetailResponse(AccountResponseDto, 'Cuenta creada correctamente.', 201)
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async createAccount(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() createAccountDto: CreateAccountDto,
  ) {
    const account = await this.accountsService.createAccount(
      requester,
      createAccountDto,
    );
    return new DetailResponseDto(account);
  }

  @Get('analytics/balance-breakdown')
  @ApiOperation({ summary: 'Obtener desglose porcentual de balances' })
  @ApiListResponse(
    AccountBalanceBreakdownDto,
    'Desglose de balances por cuenta.',
  )
  getAccountBalanceBreakdown(@CurrentUser() requester: AuthenticatedUser) {
    return this.accountsService.getAccountBalanceBreakdown(requester);
  }

  @Get('credit-cards')
  @ApiOperation({
    summary: 'Listar tarjetas de crédito con deuda, disponible, corte y pago',
  })
  @ApiListResponse(CreditCardSummaryDto, 'Tarjetas de crédito activas.')
  findCreditCards(@CurrentUser() requester: AuthenticatedUser) {
    return this.accountsService.findCreditCards(requester);
  }

  @Get()
  @ApiOperation({ summary: 'Listar cuentas' })
  @ApiListOrPageResponse(
    AccountResponseDto,
    'Listado de cuentas con o sin paginacion.',
  )
  @ApiUnauthorizedResponse({
    description: 'JWT invalido o ausente.',
    type: ErrorDto,
  })
  findManyAccounts(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() searchParams: AccountSearchParamsDto,
  ) {
    return this.accountsService.findManyAccounts(requester, searchParams);
  }

  @Get(':accountId')
  @ApiOperation({ summary: 'Obtener cuenta por ID' })
  @ApiDetailResponse(AccountResponseDto, 'Cuenta encontrada.')
  @ApiNotFoundResponse({ description: 'Cuenta no encontrada.', type: ErrorDto })
  async getAccountById(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    const account = await this.accountsService.findAccountById(
      requester,
      accountId,
    );
    return new DetailResponseDto(account);
  }

  @Put(':accountId')
  @ApiOperation({ summary: 'Actualizar cuenta' })
  @ApiDetailResponse(AccountResponseDto, 'Cuenta actualizada correctamente.')
  @ApiNotFoundResponse({ description: 'Cuenta no encontrada.', type: ErrorDto })
  async updateAccount(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() updateAccountDto: UpdateAccountDto,
  ) {
    const account = await this.accountsService.updateAccount(
      requester,
      accountId,
      updateAccountDto,
    );
    return new DetailResponseDto(account);
  }

  @Delete(':accountId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Desactivar cuenta' })
  @ApiNoContent('Cuenta desactivada correctamente.')
  async deactivateAccount(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    await this.accountsService.deactivateAccount(requester, accountId);
  }
}
