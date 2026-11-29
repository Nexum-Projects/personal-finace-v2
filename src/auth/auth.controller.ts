import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ErrorDto } from '../common/dto/error.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { DetailResponseDto } from '../common/responses/detail-response.dto';
import { ApiDetailResponse } from '../common/swagger/api-response.decorators';
import { AuthService } from './auth.service';
import { InvitationsService } from './invitations.service';
import { AuthResponseDto } from './dto/auth-response.dto';
import { InvitationPreviewResponseDto } from './dto/invitation-response.dto';
import { InvitationTokenRequestDto } from './dto/invitation-token-request.dto';
import { ChangePasswordRequestDto } from './dto/change-password-request.dto';
import { EmailVerificationConfirmRequestDto } from './dto/email-verification-confirm-request.dto';
import { EmailVerificationRequestDto } from './dto/email-verification-request.dto';
import { LoginRequestDto } from './dto/login-request.dto';
import { PasswordResetConfirmRequestDto } from './dto/password-reset-confirm-request.dto';
import { PasswordResetRequestDto } from './dto/password-reset-request.dto';
import { RefreshTokenRequestDto } from './dto/refresh-token-request.dto';
import { RegisterRequestDto } from './dto/register-request.dto';
import { TokenResponseDto } from './dto/token-response.dto';

@Controller('api/auth')
@ApiTags('Auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly invitationsService: InvitationsService,
  ) {}

  @Post('register')
  @ApiOperation({
    summary: 'Registrar usuario con invitacion',
    description:
      'Exige el token de una invitacion pendiente y su mismo correo. El rol siempre es USER y el correo queda verificado.',
  })
  @ApiBody({ type: RegisterRequestDto })
  @ApiDetailResponse(
    TokenResponseDto,
    'Usuario registrado correctamente con access y refresh token.',
    HttpStatus.CREATED,
  )
  @ApiBadRequestResponse({
    description:
      'Solicitud invalida, o invitacion usada, revocada, caducada, inexistente o de otro correo (BAD_REQUEST/INVITATION_INVALID).',
    type: ErrorDto,
  })
  async register(@Body() signUpRequest: RegisterRequestDto) {
    const response = await this.authService.register(signUpRequest);
    return new DetailResponseDto(response);
  }

  @Post('invitations/preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Consultar una invitacion por su token' })
  @ApiBody({ type: InvitationTokenRequestDto })
  @ApiDetailResponse(InvitationPreviewResponseDto, 'Invitacion pendiente.')
  @ApiBadRequestResponse({
    description: 'Invitacion invalida (BAD_REQUEST/INVITATION_INVALID).',
    type: ErrorDto,
  })
  async previewInvitation(@Body() request: InvitationTokenRequestDto) {
    return new DetailResponseDto(
      await this.invitationsService.preview(request.token),
    );
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesion' })
  @ApiBody({ type: LoginRequestDto })
  @ApiDetailResponse(TokenResponseDto, 'Autenticacion exitosa.')
  @ApiBadRequestResponse({
    description: 'Credenciales invalidas.',
    type: ErrorDto,
  })
  async login(@Body() loginRequest: LoginRequestDto) {
    const response = await this.authService.login(loginRequest);
    return new DetailResponseDto(response);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renovar la sesion con el refresh token' })
  @ApiBody({ type: RefreshTokenRequestDto })
  @ApiDetailResponse(TokenResponseDto, 'Sesion renovada.')
  @ApiUnauthorizedResponse({
    description:
      'Refresh token invalido, expirado o anterior al ultimo cambio de password.',
    type: ErrorDto,
  })
  async refresh(@Body() request: RefreshTokenRequestDto) {
    const response = await this.authService.refresh(request);
    return new DetailResponseDto(response);
  }

  @Post('password-reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Solicitar reseteo de password' })
  @ApiOkResponse({
    description: 'Resultado de la solicitud de reseteo.',
    type: AuthResponseDto,
  })
  async requestPasswordReset(
    @Body() request: PasswordResetRequestDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      await this.authService.requestPasswordReset(request);
      return new AuthResponseDto(
        'If the email exists, a password reset link has been sent',
      );
    } catch (error) {
      response.status(HttpStatus.BAD_REQUEST);
      return new AuthResponseDto(
        `Password reset request failed: ${(error as Error).message}`,
      );
    }
  }

  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirmar reseteo de password' })
  @ApiOkResponse({
    description: 'Password actualizado o error controlado.',
    type: AuthResponseDto,
  })
  async confirmPasswordReset(
    @Body() request: PasswordResetConfirmRequestDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      return await this.authService.confirmPasswordReset(request);
    } catch (error) {
      const message = (error as Error).message;
      if (message.includes('Invalid') || message.includes('expired')) {
        response.status(HttpStatus.BAD_REQUEST);
        return new AuthResponseDto(message);
      }
      response.status(HttpStatus.INTERNAL_SERVER_ERROR);
      return new AuthResponseDto(
        `Password reset confirmation failed: ${message}`,
      );
    }
  }

  @Post('confirm-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirmar correo electronico' })
  @ApiOkResponse({
    description: 'Correo confirmado o error controlado.',
    type: AuthResponseDto,
  })
  async confirmEmail(
    @Body() request: EmailVerificationConfirmRequestDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      return await this.authService.confirmEmailVerification(request);
    } catch (error) {
      const message = (error as Error).message;
      if (message.includes('Invalid') || message.includes('expired')) {
        response.status(HttpStatus.BAD_REQUEST);
        return new AuthResponseDto(message);
      }
      response.status(HttpStatus.INTERNAL_SERVER_ERROR);
      return new AuthResponseDto(`Email verification failed: ${message}`);
    }
  }

  @Post('confirm-email/request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Solicitar nuevo correo de verificacion' })
  @ApiOkResponse({
    description: 'Resultado del envio de correo de verificacion.',
    type: AuthResponseDto,
  })
  async requestEmailVerification(
    @Body() request: EmailVerificationRequestDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      return await this.authService.requestEmailVerification(request);
    } catch (error) {
      response.status(HttpStatus.BAD_REQUEST);
      return new AuthResponseDto(
        `Email verification request failed: ${(error as Error).message}`,
      );
    }
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({ summary: 'Cambiar password del usuario autenticado' })
  @ApiOkResponse({
    description: 'Password actualizado correctamente.',
    type: AuthResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'JWT invalido o ausente.',
    type: ErrorDto,
  })
  async changePassword(
    @CurrentUser() requester: AuthenticatedUser,
    @Body() request: ChangePasswordRequestDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      return await this.authService.changePassword(requester, request);
    } catch (error) {
      response.status(HttpStatus.BAD_REQUEST);
      return new AuthResponseDto(
        `Change password failed: ${(error as Error).message}`,
      );
    }
  }
}
