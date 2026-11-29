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
  ApiListResponse,
  ApiNoContent,
} from '../common/swagger/api-response.decorators';
import { CreateSavingsGoalDto } from './dto/create-savings-goal.dto';
import { SavingsGoalResponseDto } from './dto/savings-goal-response.dto';
import { SavingsGoalSearchParamsDto } from './dto/savings-goal-search-params.dto';
import { UpdateSavingsGoalDto } from './dto/update-savings-goal.dto';
import { SavingsGoalsService } from './savings-goals.service';

@Controller('api/savings-goals')
@UseGuards(JwtAuthGuard)
@ApiTags('Savings goals')
@ApiBearerAuth('bearerAuth')
@ApiUnauthorizedResponse({
  description: 'JWT invalido o ausente.',
  type: ErrorDto,
})
export class SavingsGoalsController {
  constructor(private readonly savingsGoalsService: SavingsGoalsService) {}

  @Post()
  @ApiOperation({ summary: 'Crear meta de ahorro' })
  @ApiDetailResponse(SavingsGoalResponseDto, 'Meta creada correctamente.', 201)
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async createGoal(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() dto: CreateSavingsGoalDto,
  ) {
    return new DetailResponseDto(
      await this.savingsGoalsService.createGoal(requester, dto),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Listar metas de ahorro con avance y proyección' })
  @ApiListResponse(SavingsGoalResponseDto, 'Metas ordenadas por prioridad.')
  findManyGoals(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() params: SavingsGoalSearchParamsDto,
  ) {
    return this.savingsGoalsService.findManyGoals(requester, params);
  }

  @Get(':goalId')
  @ApiOperation({ summary: 'Obtener meta de ahorro' })
  @ApiDetailResponse(SavingsGoalResponseDto, 'Meta encontrada.')
  @ApiNotFoundResponse({ description: 'Meta no encontrada.', type: ErrorDto })
  async findGoalById(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('goalId', new ParseUUIDPipe()) goalId: string,
  ) {
    return new DetailResponseDto(
      await this.savingsGoalsService.findGoalById(requester, goalId),
    );
  }

  @Put(':goalId')
  @ApiOperation({ summary: 'Actualizar meta de ahorro' })
  @ApiDetailResponse(SavingsGoalResponseDto, 'Meta actualizada correctamente.')
  async updateGoal(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('goalId', new ParseUUIDPipe()) goalId: string,
    @Body() dto: UpdateSavingsGoalDto,
  ) {
    return new DetailResponseDto(
      await this.savingsGoalsService.updateGoal(requester, goalId, dto),
    );
  }

  @Delete(':goalId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar meta de ahorro' })
  @ApiNoContent('Meta eliminada correctamente.')
  async deleteGoal(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('goalId', new ParseUUIDPipe()) goalId: string,
  ) {
    await this.savingsGoalsService.deleteGoal(requester, goalId);
  }

  @Post(':goalId/achieve')
  @HttpCode(200)
  @ApiOperation({ summary: 'Marcar meta como cumplida' })
  @ApiDetailResponse(SavingsGoalResponseDto, 'Meta marcada como cumplida.')
  async achieveGoal(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('goalId', new ParseUUIDPipe()) goalId: string,
  ) {
    return new DetailResponseDto(
      await this.savingsGoalsService.achieveGoal(requester, goalId),
    );
  }

  @Post(':goalId/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancelar meta' })
  @ApiDetailResponse(SavingsGoalResponseDto, 'Meta cancelada.')
  async cancelGoal(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('goalId', new ParseUUIDPipe()) goalId: string,
  ) {
    return new DetailResponseDto(
      await this.savingsGoalsService.cancelGoal(requester, goalId),
    );
  }
}
