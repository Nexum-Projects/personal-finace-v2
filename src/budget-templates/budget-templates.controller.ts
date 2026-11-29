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
  ApiNoContent,
} from '../common/swagger/api-response.decorators';
import { BudgetTemplatesService } from './budget-templates.service';
import { BudgetTemplateResponseDto } from './dto/budget-template-response.dto';
import { SaveBudgetTemplateDto } from './dto/save-budget-template.dto';

@Controller('api/budget-template')
@UseGuards(JwtAuthGuard)
@ApiTags('Budget Template')
@ApiBearerAuth('bearerAuth')
@ApiUnauthorizedResponse({
  description: 'JWT invalido o ausente.',
  type: ErrorDto,
})
export class BudgetTemplatesController {
  constructor(private readonly templatesService: BudgetTemplatesService) {}

  @Get()
  @ApiOperation({ summary: 'Obtener la plantilla de presupuesto del usuario' })
  @ApiDetailResponse(BudgetTemplateResponseDto, 'Plantilla de presupuesto.')
  @ApiNotFoundResponse({
    description: 'El usuario no tiene plantilla.',
    type: ErrorDto,
  })
  async getTemplate(@CurrentUser() requester: AuthenticatedUser) {
    return new DetailResponseDto(
      await this.templatesService.getTemplate(requester),
    );
  }

  @Put()
  @ApiOperation({ summary: 'Crear o reemplazar la plantilla de presupuesto' })
  @ApiDetailResponse(BudgetTemplateResponseDto, 'Plantilla guardada.')
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  @ApiNotFoundResponse({
    description: 'Categoria no encontrada.',
    type: ErrorDto,
  })
  async saveTemplate(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() dto: SaveBudgetTemplateDto,
  ) {
    return new DetailResponseDto(
      await this.templatesService.saveTemplate(requester, dto),
    );
  }

  @Post('from-period/:monthlyPeriodId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Guardar un periodo como plantilla' })
  @ApiDetailResponse(BudgetTemplateResponseDto, 'Plantilla guardada.')
  @ApiBadRequestResponse({
    description: 'El periodo no tiene presupuestos.',
    type: ErrorDto,
  })
  @ApiNotFoundResponse({
    description: 'Periodo no encontrado.',
    type: ErrorDto,
  })
  async saveFromPeriod(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('monthlyPeriodId', new ParseUUIDPipe()) monthlyPeriodId: string,
  ) {
    return new DetailResponseDto(
      await this.templatesService.saveFromPeriod(requester, monthlyPeriodId),
    );
  }

  @Delete()
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar la plantilla de presupuesto' })
  @ApiNoContent('Plantilla eliminada.')
  @ApiNotFoundResponse({
    description: 'El usuario no tiene plantilla.',
    type: ErrorDto,
  })
  async deleteTemplate(@CurrentUser() requester: AuthenticatedUser) {
    await this.templatesService.deleteTemplate(requester);
  }
}
