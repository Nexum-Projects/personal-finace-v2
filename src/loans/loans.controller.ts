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
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ErrorDto } from '../common/dto/error.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { DetailResponseDto } from '../common/responses/detail-response.dto';
import {
  ApiDetailResponse,
  ApiListOrPageResponse,
  ApiNoContent,
} from '../common/swagger/api-response.decorators';
import { CreateLoanPaymentDto } from './dto/create-loan-payment.dto';
import { CreateLoanDto } from './dto/create-loan.dto';
import { LoanResponseDto } from './dto/loan-response.dto';
import { LoanSearchParamsDto } from './dto/loan-search-params.dto';
import { UpdateLoanPaymentDto } from './dto/update-loan-payment.dto';
import { UpdateLoanDto } from './dto/update-loan.dto';
import { LoansService } from './loans.service';

@Controller('api/loans')
@UseGuards(JwtAuthGuard)
@ApiTags('Loans')
@ApiBearerAuth('bearerAuth')
@ApiUnauthorizedResponse({
  description: 'JWT invalido o ausente.',
  type: ErrorDto,
})
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Post()
  @ApiOperation({ summary: 'Crear préstamo' })
  @ApiDetailResponse(LoanResponseDto, 'Préstamo creado correctamente.', 201)
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async createLoan(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() dto: CreateLoanDto,
  ) {
    return new DetailResponseDto(
      await this.loansService.createLoan(requester, dto),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Listar préstamos' })
  @ApiListOrPageResponse(
    LoanResponseDto,
    'Listado de préstamos con o sin paginacion.',
  )
  findManyLoans(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() searchParams: LoanSearchParamsDto,
  ) {
    return this.loansService.findManyLoans(requester, searchParams);
  }

  @Get(':loanId')
  @ApiOperation({ summary: 'Obtener préstamo con tabla de pagos y abonos' })
  @ApiDetailResponse(LoanResponseDto, 'Préstamo encontrado.')
  @ApiNotFoundResponse({
    description: 'Préstamo no encontrado.',
    type: ErrorDto,
  })
  async findLoanById(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('loanId', new ParseUUIDPipe()) loanId: string,
  ) {
    return new DetailResponseDto(
      await this.loansService.findLoanById(requester, loanId),
    );
  }

  @Put(':loanId')
  @ApiOperation({ summary: 'Actualizar préstamo' })
  @ApiDetailResponse(LoanResponseDto, 'Préstamo actualizado correctamente.')
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async updateLoan(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('loanId', new ParseUUIDPipe()) loanId: string,
    @Body() dto: UpdateLoanDto,
  ) {
    return new DetailResponseDto(
      await this.loansService.updateLoan(requester, loanId, dto),
    );
  }

  @Delete(':loanId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar préstamo y revertir sus saldos' })
  @ApiNoContent('Préstamo eliminado correctamente.')
  async deleteLoan(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('loanId', new ParseUUIDPipe()) loanId: string,
  ) {
    await this.loansService.deleteLoan(requester, loanId);
  }

  @Post(':loanId/payments')
  @ApiOperation({ summary: 'Registrar abono' })
  @ApiDetailResponse(LoanResponseDto, 'Abono registrado correctamente.', 201)
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async createPayment(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('loanId', new ParseUUIDPipe()) loanId: string,
    @Body() dto: CreateLoanPaymentDto,
  ) {
    return new DetailResponseDto(
      await this.loansService.createPayment(requester, loanId, dto),
    );
  }

  @Put(':loanId/payments/:paymentId')
  @ApiOperation({ summary: 'Actualizar abono' })
  @ApiDetailResponse(LoanResponseDto, 'Abono actualizado correctamente.')
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async updatePayment(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('loanId', new ParseUUIDPipe()) loanId: string,
    @Param('paymentId', new ParseUUIDPipe()) paymentId: string,
    @Body() dto: UpdateLoanPaymentDto,
  ) {
    return new DetailResponseDto(
      await this.loansService.updatePayment(requester, loanId, paymentId, dto),
    );
  }

  @Delete(':loanId/payments/:paymentId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar abono y revertir su saldo' })
  @ApiNoContent('Abono eliminado correctamente.')
  async deletePayment(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('loanId', new ParseUUIDPipe()) loanId: string,
    @Param('paymentId', new ParseUUIDPipe()) paymentId: string,
  ) {
    await this.loansService.deletePayment(requester, loanId, paymentId);
  }
}
