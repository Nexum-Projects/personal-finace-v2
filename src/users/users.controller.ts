import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorDto } from '../common/dto/error.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Role } from '../common/enums/role.enum';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { DetailResponseDto } from '../common/responses/detail-response.dto';
import {
  ApiDetailResponse,
  ApiListOrPageResponse,
} from '../common/swagger/api-response.decorators';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserSearchParamsDto } from './dto/user-search-params.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { UsersService } from './users.service';

@Controller('api/users')
@UseGuards(JwtAuthGuard)
@ApiTags('Users')
@ApiBearerAuth('bearerAuth')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar usuarios' })
  @ApiListOrPageResponse(
    UserResponseDto,
    'Lista de usuarios con o sin paginacion.',
  )
  @ApiUnauthorizedResponse({ description: 'JWT invalido o ausente.', type: ErrorDto })
  findManyUsers(
    @CurrentUser() requester: AuthenticatedUser,
    @Query() searchParams: UserSearchParamsDto,
  ) {
    return this.usersService.findManyUsers(requester, searchParams);
  }

  @Get('by-email/:email')
  @ApiOperation({ summary: 'Buscar usuario por email' })
  @ApiDetailResponse(UserResponseDto, 'Usuario encontrado.')
  @ApiNotFoundResponse({ description: 'Usuario no encontrado.', type: ErrorDto })
  async getUserByEmail(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('email') email: string,
  ) {
    const user = await this.usersService.findUserByEmail(requester, email);
    return new DetailResponseDto(user);
  }

  @Patch(':userId/activate')
  @UseGuards(RolesGuard)
  @Roles(Role.SYSADMIN)
  @ApiOperation({
    summary: 'Activar usuario (solo SYSADMIN)',
  })
  @ApiDetailResponse(UserResponseDto, 'Usuario activado.')
  @ApiForbiddenResponse({ description: 'Sin permisos suficientes.', type: ErrorDto })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado.', type: ErrorDto })
  async activateUser(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('userId', new ParseUUIDPipe()) userId: string,
  ) {
    const user = await this.usersService.setUserActiveStatus(
      requester,
      userId,
      true,
    );
    return new DetailResponseDto(user);
  }

  @Patch(':userId/deactivate')
  @UseGuards(RolesGuard)
  @Roles(Role.SYSADMIN)
  @ApiOperation({
    summary: 'Desactivar usuario (solo SYSADMIN)',
  })
  @ApiDetailResponse(UserResponseDto, 'Usuario desactivado.')
  @ApiBadRequestResponse({
    description: 'No puedes desactivar tu propia cuenta.',
    type: ErrorDto,
  })
  @ApiForbiddenResponse({ description: 'Sin permisos suficientes.', type: ErrorDto })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado.', type: ErrorDto })
  async deactivateUser(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('userId', new ParseUUIDPipe()) userId: string,
  ) {
    const user = await this.usersService.setUserActiveStatus(
      requester,
      userId,
      false,
    );
    return new DetailResponseDto(user);
  }

  @Get(':userId')
  @ApiOperation({ summary: 'Obtener usuario por ID' })
  @ApiDetailResponse(UserResponseDto, 'Usuario encontrado.')
  @ApiNotFoundResponse({ description: 'Usuario no encontrado.', type: ErrorDto })
  async getUserById(
    @CurrentUser() requester: AuthenticatedUser,
    @Param('userId', new ParseUUIDPipe()) userId: string,
  ) {
    const user = await this.usersService.findUserById(requester, userId);
    return new DetailResponseDto(user);
  }

  @Put()
  @ApiOperation({ summary: 'Actualizar usuario autenticado' })
  @ApiDetailResponse(UserResponseDto, 'Usuario actualizado correctamente.')
  @ApiBadRequestResponse({ description: 'Solicitud invalida.', type: ErrorDto })
  async update(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() body: UpdateUserDto,
  ) {
    const user = await this.usersService.update(requester, body);
    return new DetailResponseDto(user);
  }
}
