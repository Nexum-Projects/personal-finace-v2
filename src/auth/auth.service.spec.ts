import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import { AppUnauthorizedException } from '../common/exceptions/unauthorized.exception';
import type { AuthTokenEntity } from '../database/entities';
import { UserEntity } from '../database/entities';
import { AuthService } from './auth.service';
import type { InvitationsService } from './invitations.service';
import { JwtService } from './jwt.service';
import type { ResendEmailService } from './resend-email.service';

describe('AuthService.refresh', () => {
  const config = new ConfigService({
    JWT_SECRET: randomBytes(32).toString('base64'),
  });
  const jwtService = new JwtService(config);
  let user: UserEntity;
  let service: AuthService;

  beforeEach(() => {
    user = Object.assign(new UserEntity(), {
      id: 'refresh-user',
      username: 'refresh',
      passwordHash: 'hash-1',
      isActive: true,
      emailVerifiedAt: new Date(),
    });
    const users = {
      findOneBy: jest.fn(({ id }: { id: string }) =>
        Promise.resolve(id === user.id ? user : null),
      ),
    } as unknown as Repository<UserEntity>;
    service = new AuthService(
      users,
      {} as Repository<AuthTokenEntity>,
      jwtService,
      {} as ResendEmailService,
      config,
      {} as InvitationsService,
    );
  });

  it('issues a new access and refresh token for a valid refresh token', async () => {
    const response = await service.refresh({
      refreshToken: jwtService.generateRefreshToken(user),
    });

    expect(jwtService.extractAccessUserId(response.accessToken)).toBe(user.id);
    expect(jwtService.extractRefreshClaims(response.refreshToken).userId).toBe(
      user.id,
    );
  });

  it.each([
    ['an access token', () => jwtService.generateToken(user)],
    [
      'a token issued before the password changed',
      () => {
        const token = jwtService.generateRefreshToken(user);
        user.passwordHash = 'hash-2';
        return token;
      },
    ],
    [
      'a token of an inactive user',
      () => {
        user.isActive = false;
        return jwtService.generateRefreshToken(user);
      },
    ],
    ['a malformed token', () => 'not-a-jwt'],
  ])('rejects %s with 401', async (_, token) => {
    await expect(
      service.refresh({ refreshToken: token() }),
    ).rejects.toBeInstanceOf(AppUnauthorizedException);
  });
});
