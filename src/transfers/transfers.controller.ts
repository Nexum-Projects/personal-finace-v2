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
  ApiNoContent,
} from '../common/swagger/api-response.decorators';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { TransferResponseDto } from './dto/transfer-response.dto';
import { TransferSearchParamsDto } from './dto/transfer-search-params.dto';
import { UpdateTransferDto } from './dto/update-transfer.dto';
import { TransfersService } from './transfers.service';

@Controller('api/transfers')
@UseGuards(JwtAuthGuard)
@ApiTags('Transfers')
@ApiBearerAuth('bearerAuth')
export class TransfersController {
  constructor(private readonly transfersService: TransfersService) {}

  @Post()
  @ApiOperation({ summary: 'Crear transferencia' })
  @ApiDetailResponse(
    TransferResponseDto,
    'Transferencia creada correctamente.',
    201,
  )
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async createTransfer(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() createTransferDto: CreateTransferDto,
  ) {
    const transfer = await this.transfersService.createTransfer(
      requester,
      createTransferDto,
    );
    return new DetailResponseDto(transfer);
  }

  @Get()
  @ApiOperation({ summary: 'Listar transferencias' })
  @ApiListOrPageResponse(
    TransferResponseDto,
    'Listado de transferencias con o sin paginacion.',
  )
  @ApiUnauthorizedResponse({
    description: 'JWT invalido o ausente.',
    type: ErrorDto,
  })
  findManyTransfers(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() searchParams: TransferSearchParamsDto,
  ) {
    return this.transfersService.findManyTransfers(requester, searchParams);
  }

  @Get(':transferId')
  @ApiOperation({ summary: 'Obtener transferencia por ID' })
  @ApiDetailResponse(TransferResponseDto, 'Transferencia encontrada.')
  @ApiNotFoundResponse({
    description: 'Transferencia no encontrada.',
    type: ErrorDto,
  })
  async findTransferById(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('transferId', new ParseUUIDPipe()) transferId: string,
  ) {
    const transfer = await this.transfersService.findTransferById(
      requester,
      transferId,
    );
    return new DetailResponseDto(transfer);
  }

  @Put(':transferId')
  @ApiOperation({ summary: 'Actualizar transferencia' })
  @ApiDetailResponse(
    TransferResponseDto,
    'Transferencia actualizada correctamente.',
  )
  async updateTransfer(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('transferId', new ParseUUIDPipe()) transferId: string,
    @Body() updateTransferDto: UpdateTransferDto,
  ) {
    const transfer = await this.transfersService.updateTransfer(
      requester,
      transferId,
      updateTransferDto,
    );
    return new DetailResponseDto(transfer);
  }

  @Delete(':transferId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Cancelar transferencia' })
  @ApiNoContent('Transferencia cancelada correctamente.')
  async cancelTransfer(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('transferId', new ParseUUIDPipe()) transferId: string,
  ) {
    await this.transfersService.cancelTransfer(requester, transferId);
  }
}
