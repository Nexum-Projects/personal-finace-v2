import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorDto } from '../common/dto/error.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { DetailResponseDto } from '../common/responses/detail-response.dto';
import {
  ApiDetailResponse,
  ApiListOrPageResponse,
} from '../common/swagger/api-response.decorators';
import { CreateInvitationRequestDto } from './dto/create-invitation-request.dto';
import {
  InvitationLinkResponseDto,
  InvitationResponseDto,
} from './dto/invitation-response.dto';
import { InvitationsService } from './invitations.service';

@Controller('api/invitations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SYSADMIN)
@ApiTags('Invitations')
@ApiBearerAuth('bearerAuth')
@ApiUnauthorizedResponse({
  description: 'JWT invalido o ausente.',
  type: ErrorDto,
})
@ApiForbiddenResponse({ description: 'Solo SYSADMIN.', type: ErrorDto })
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  @Post()
  @ApiOperation({
    summary: 'Crear invitacion (solo SYSADMIN)',
    description:
      'Devuelve el enlace de registro; solo se muestra aqui. Revoca la invitacion pendiente previa del mismo correo.',
  })
  @ApiBody({ type: CreateInvitationRequestDto })
  @ApiDetailResponse(
    InvitationLinkResponseDto,
    'Invitacion creada.',
    HttpStatus.CREATED,
  )
  @ApiBadRequestResponse({
    description: 'El correo ya pertenece a un usuario.',
    type: ErrorDto,
  })
  async create(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() request: CreateInvitationRequestDto,
  ) {
    return new DetailResponseDto(
      await this.invitationsService.create(requester, request),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Listar invitaciones (solo SYSADMIN)' })
  @ApiListOrPageResponse(
    InvitationResponseDto,
    'Invitaciones, las mas recientes primero.',
  )
  findAll() {
    return this.invitationsService.findAll();
  }

  @Patch(':invitationId/revoke')
  @ApiOperation({ summary: 'Revocar invitacion (solo SYSADMIN)' })
  @ApiDetailResponse(InvitationResponseDto, 'Invitacion revocada.')
  @ApiBadRequestResponse({
    description: 'La invitacion ya se uso.',
    type: ErrorDto,
  })
  @ApiNotFoundResponse({
    description: 'Invitacion no encontrada.',
    type: ErrorDto,
  })
  async revoke(
    @Param('invitationId', new ParseUUIDPipe()) invitationId: string,
  ) {
    return new DetailResponseDto(
      await this.invitationsService.revoke(invitationId),
    );
  }
}
