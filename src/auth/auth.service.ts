import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { compare, hash } from 'bcryptjs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthTokenType } from '../common/enums/auth-token-type.enum';
import { AppUnauthorizedException } from '../common/exceptions/unauthorized.exception';
import { Currency } from '../common/enums/currency.enum';
import { PreferredLanguage } from '../common/enums/preferred-language.enum';
import { Role } from '../common/enums/role.enum';
import { UserTimeZone } from '../common/enums/user-time-zone.enum';
import {
  AuthTokenEntity,
  InvitationEntity,
  UserEntity,
} from '../database/entities';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { generateUrlSafeToken, sha256Hex } from './token.util';
import { AuthResponseDto } from './dto/auth-response.dto';
import { ChangePasswordRequestDto } from './dto/change-password-request.dto';
import { EmailVerificationConfirmRequestDto } from './dto/email-verification-confirm-request.dto';
import { EmailVerificationRequestDto } from './dto/email-verification-request.dto';
import { LoginRequestDto } from './dto/login-request.dto';
import { PasswordResetConfirmRequestDto } from './dto/password-reset-confirm-request.dto';
import { PasswordResetRequestDto } from './dto/password-reset-request.dto';
import { RefreshTokenRequestDto } from './dto/refresh-token-request.dto';
import { RegisterRequestDto } from './dto/register-request.dto';
import { TokenResponseDto } from './dto/token-response.dto';
import {
  INVITATION_INVALID_MESSAGE,
  InvitationsService,
  normalizeEmail,
} from './invitations.service';
import { JwtService } from './jwt.service';
import { ResendEmailService } from './resend-email.service';

@Injectable()
export class AuthService {
  private readonly defaultCurrency = Currency.GTQ;
  private readonly defaultTimeZone = UserTimeZone.AMERICA_GUATEMALA;
  private readonly defaultLanguage = PreferredLanguage.ES;

  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    @InjectRepository(AuthTokenEntity)
    private readonly authTokensRepository: Repository<AuthTokenEntity>,
    private readonly jwtService: JwtService,
    private readonly resendEmailService: ResendEmailService,
    private readonly configService: ConfigService,
    private readonly invitationsService: InvitationsService,
  ) {}

  async register(signUpRequest: RegisterRequestDto): Promise<TokenResponseDto> {
    const savedUser = await this.usersRepository.manager.transaction(
      async (manager) => {
        const invitation = await this.invitationsService.findPending(
          manager,
          signUpRequest.invitationToken,
          true,
        );
        if (invitation.email !== normalizeEmail(signUpRequest.email)) {
          throw new Error(INVITATION_INVALID_MESSAGE);
        }

        const users = manager.getRepository(UserEntity);
        if (await users.findOneBy({ username: signUpRequest.username })) {
          throw new Error(`Username already exists: ${signUpRequest.username}`);
        }
        if (await users.findOneBy({ email: invitation.email })) {
          throw new Error(`Email already exists: ${invitation.email}`);
        }

        const user = await users.save(
          users.create({
            username: signUpRequest.username,
            email: invitation.email,
            passwordHash: await hash(signUpRequest.password, 10),
            role: Role.USER,
            preferredCurrency:
              signUpRequest.preferredCurrency ?? this.defaultCurrency,
            timeZone: signUpRequest.timeZone ?? this.defaultTimeZone,
            preferredLanguage:
              signUpRequest.preferredLanguage ?? this.defaultLanguage,
            isActive: true,
            // Only the invited person has the link, so the email is proven.
            emailVerifiedAt: new Date(),
          }),
        );

        invitation.usedAt = new Date();
        await manager.getRepository(InvitationEntity).save(invitation);
        return user;
      },
    );

    return new TokenResponseDto(
      this.jwtService.generateToken(savedUser),
      this.jwtService.generateRefreshToken(savedUser),
    );
  }

  async login(loginRequest: LoginRequestDto): Promise<TokenResponseDto> {
    const identifier = loginRequest.usernameOrEmail;
    const user =
      (await this.usersRepository.findOneBy({ username: identifier })) ??
      (await this.usersRepository.findOneBy({ email: identifier }));

    if (!user) {
      throw new Error('Invalid credentials');
    }

    if (!user.isActive) {
      throw new Error('User account is inactive');
    }

    if (!user.emailVerifiedAt) {
      throw new Error('User account is not verified');
    }

    const passwordMatches = await compare(
      loginRequest.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new Error('Invalid credentials');
    }

    return new TokenResponseDto(
      this.jwtService.generateToken(user),
      this.jwtService.generateRefreshToken(user),
    );
  }

  async refresh(request: RefreshTokenRequestDto): Promise<TokenResponseDto> {
    let claims: { userId: string; passwordStamp: string };
    try {
      claims = this.jwtService.extractRefreshClaims(request.refreshToken);
    } catch {
      throw new AppUnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.usersRepository.findOneBy({ id: claims.userId });
    if (
      !user?.isActive ||
      !user.emailVerifiedAt ||
      claims.passwordStamp !== this.jwtService.passwordStamp(user)
    ) {
      throw new AppUnauthorizedException('Invalid or expired refresh token');
    }

    return new TokenResponseDto(
      this.jwtService.generateToken(user),
      this.jwtService.generateRefreshToken(user),
    );
  }

  async requestPasswordReset(request: PasswordResetRequestDto): Promise<void> {
    const user = await this.usersRepository.findOneBy({ email: request.email });
    if (!user) {
      return;
    }

    await this.invalidateTokens(user.id, AuthTokenType.PASSWORD_RESET);

    const rawToken = generateUrlSafeToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(
      Date.now() +
        this.getMinutes('PASSWORD_RESET_EXPIRATION_MINUTES', 60) * 60 * 1000,
    );

    await this.authTokensRepository.save(
      this.authTokensRepository.create({
        userId: user.id,
        tokenType: AuthTokenType.PASSWORD_RESET,
        tokenHash,
        expiresAt,
        used: false,
      }),
    );

    await this.resendEmailService.sendEmail(
      user.email,
      'Reset your password',
      this.buildPasswordResetHtml(
        user.username,
        this.buildFrontendUrl(
          'PASSWORD_RESET_PATH',
          '/reset-password',
          rawToken,
        ),
      ),
    );
  }

  async confirmPasswordReset(
    request: PasswordResetConfirmRequestDto,
  ): Promise<AuthResponseDto> {
    const tokenHash = sha256Hex(request.token);
    const token = await this.findValidToken(
      tokenHash,
      AuthTokenType.PASSWORD_RESET,
    );

    if (!token.user) {
      throw new Error('Invalid or expired reset token');
    }

    token.user.passwordHash = await hash(request.newPassword, 10);
    await this.usersRepository.save(token.user);

    token.used = true;
    token.usedAt = new Date();
    await this.authTokensRepository.save(token);
    await this.invalidateTokens(token.user.id, AuthTokenType.PASSWORD_RESET);

    return new AuthResponseDto('Password reset successfully', token.user);
  }

  async changePassword(
    requester: AuthenticatedUser,
    request: ChangePasswordRequestDto,
  ): Promise<AuthResponseDto> {
    const user = await this.usersRepository.findOneBy({ id: requester.id });
    if (!user) {
      throw new Error('User not found');
    }

    const passwordMatches = await compare(
      request.currentPassword,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new Error('Current password is incorrect');
    }

    user.passwordHash = await hash(request.newPassword, 10);
    await this.usersRepository.save(user);
    await this.invalidateTokens(user.id, AuthTokenType.PASSWORD_RESET);

    return new AuthResponseDto('Password changed successfully', user);
  }

  async confirmEmailVerification(
    request: EmailVerificationConfirmRequestDto,
  ): Promise<AuthResponseDto> {
    const tokenHash = sha256Hex(request.token);
    const token = await this.findValidToken(
      tokenHash,
      AuthTokenType.EMAIL_VERIFICATION,
    );

    if (!token.user) {
      throw new Error('Invalid or expired verification token');
    }

    if (!token.user.emailVerifiedAt) {
      token.user.emailVerifiedAt = new Date();
      await this.usersRepository.save(token.user);
    }

    token.used = true;
    token.usedAt = new Date();
    await this.authTokensRepository.save(token);
    await this.invalidateTokens(
      token.user.id,
      AuthTokenType.EMAIL_VERIFICATION,
    );

    return new AuthResponseDto('Email verified successfully', token.user);
  }

  async requestEmailVerification(
    request: EmailVerificationRequestDto,
  ): Promise<AuthResponseDto> {
    const user = await this.usersRepository.findOneBy({ email: request.email });
    if (!user) {
      throw new Error('Email not found');
    }

    if (user.emailVerifiedAt) {
      throw new Error('Email is already verified');
    }

    await this.sendEmailVerification(user);
    return new AuthResponseDto('Verification email sent', user);
  }

  private async sendEmailVerification(user: UserEntity): Promise<void> {
    if (user.emailVerifiedAt) {
      return;
    }

    await this.invalidateTokens(user.id, AuthTokenType.EMAIL_VERIFICATION);

    const rawToken = generateUrlSafeToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(
      Date.now() +
        this.getMinutes('EMAIL_VERIFICATION_EXPIRATION_MINUTES', 1440) *
          60 *
          1000,
    );

    await this.authTokensRepository.save(
      this.authTokensRepository.create({
        userId: user.id,
        tokenType: AuthTokenType.EMAIL_VERIFICATION,
        tokenHash,
        expiresAt,
        used: false,
      }),
    );

    await this.resendEmailService.sendEmail(
      user.email,
      'Confirm your email',
      this.buildEmailVerificationHtml(
        user.username,
        this.buildFrontendUrl(
          'EMAIL_VERIFICATION_PATH',
          '/confirm-email',
          rawToken,
        ),
      ),
    );
  }

  private async invalidateTokens(
    userId: string,
    tokenType: AuthTokenType,
  ): Promise<void> {
    await this.authTokensRepository
      .createQueryBuilder()
      .update(AuthTokenEntity)
      .set({
        used: true,
        usedAt: new Date(),
      })
      .where('user_id = :userId', { userId })
      .andWhere('token_type = :tokenType', { tokenType })
      .andWhere('used = false')
      .execute();
  }

  private async findValidToken(
    tokenHash: string,
    tokenType: AuthTokenType,
  ): Promise<AuthTokenEntity> {
    const token = await this.authTokensRepository.findOne({
      where: {
        tokenHash,
        tokenType,
        used: false,
      },
      relations: ['user'],
      order: {
        createdAt: 'DESC',
      },
    });

    if (!token || token.expiresAt.getTime() <= Date.now()) {
      throw new Error(
        tokenType === AuthTokenType.PASSWORD_RESET
          ? 'Invalid or expired reset token'
          : 'Invalid or expired verification token',
      );
    }

    return token;
  }

  private buildFrontendUrl(
    pathKey: string,
    fallbackPath: string,
    rawToken: string,
  ): string {
    const base = (
      this.configService.get<string>('FRONTEND_BASE_URL') ??
      'http://localhost:3000'
    ).trim();
    let path = (this.configService.get<string>(pathKey) ?? fallbackPath).trim();

    if (!path.startsWith('/')) {
      path = `/${path}`;
    }

    return `${base.replace(/\/+$/, '')}${path}?token=${rawToken}`;
  }

  private buildPasswordResetHtml(username: string, link: string): string {
    return `
      <div style="font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;">
        <h2 style="margin: 0 0 12px 0;">Password reset</h2>
        <p style="margin: 0 0 12px 0;">Hi ${username ?? ''},</p>
        <p style="margin: 0 0 16px 0;">Click the button below to reset your password. This link expires soon.</p>
        <p style="margin: 0 0 16px 0;">
          <a href="${link}" style="display:inline-block;background:#2563eb;color:#fff;padding:10px 14px;border-radius:8px;text-decoration:none;">
            Reset password
          </a>
        </p>
        <p style="margin: 0;color:#6b7280;font-size: 12px;">If you didn't request this, you can ignore this email.</p>
      </div>
    `;
  }

  private buildEmailVerificationHtml(username: string, link: string): string {
    return `
      <div style="font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;">
        <h2 style="margin: 0 0 12px 0;">Confirm your email</h2>
        <p style="margin: 0 0 12px 0;">Hi ${username ?? ''},</p>
        <p style="margin: 0 0 16px 0;">Click the button below to verify your email address.</p>
        <p style="margin: 0 0 16px 0;">
          <a href="${link}" style="display:inline-block;background:#16a34a;color:#fff;padding:10px 14px;border-radius:8px;text-decoration:none;">
            Confirm email
          </a>
        </p>
        <p style="margin: 0;color:#6b7280;font-size: 12px;">If you didn't create this account, you can ignore this email.</p>
      </div>
    `;
  }

  private getMinutes(key: string, fallback: number): number {
    return Number(this.configService.get<string>(key) ?? fallback);
  }
}
