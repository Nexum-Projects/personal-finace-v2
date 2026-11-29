import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import type { EntityManager, Repository } from 'typeorm';
import { Role } from '../common/enums/role.enum';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import type { AuthTokenEntity } from '../database/entities';
import { InvitationEntity, UserEntity } from '../database/entities';
import { AuthService } from './auth.service';
import { invitationStatus } from './dto/invitation-response.dto';
import {
  INVITATION_INVALID_MESSAGE,
  InvitationsService,
} from './invitations.service';
import { JwtService } from './jwt.service';
import type { ResendEmailService } from './resend-email.service';
import { sha256Hex } from './token.util';

const admin = { id: 'admin-id', role: Role.SYSADMIN } as never;

function setup() {
  const invitations: InvitationEntity[] = [];
  const users: UserEntity[] = [];
  const matches = <T>(row: T, where: Record<string, unknown>) =>
    Object.entries(where).every(
      ([key, value]) => (row as Record<string, unknown>)[key] === value,
    );

  const invitationsRepo = {
    create: (data: Partial<InvitationEntity>) =>
      Object.assign(new InvitationEntity(), data),
    save: jest.fn((invitation: InvitationEntity) => {
      if (!invitation.id) {
        invitation.id = `inv-${invitations.length + 1}`;
        invitation.createdAt = new Date();
        invitations.push(invitation);
      }
      return Promise.resolve(invitation);
    }),
    // Only the call shape used by create(): pending invitations of one email.
    update: jest.fn((where: { email: string }, patch: object) => {
      invitations
        .filter((i) => i.email === where.email && !i.usedAt && !i.revokedAt)
        .forEach((i) => Object.assign(i, patch));
      return Promise.resolve();
    }),
    find: () => Promise.resolve([...invitations].reverse()),
    findOneBy: (where: Record<string, unknown>) =>
      Promise.resolve(invitations.find((i) => matches(i, where)) ?? null),
    findOne: ({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(invitations.find((i) => matches(i, where)) ?? null),
  };
  const usersRepo = {
    create: (data: Partial<UserEntity>) =>
      Object.assign(new UserEntity(), data),
    save: (user: UserEntity) => {
      user.id = `user-${users.length + 1}`;
      users.push(user);
      return Promise.resolve(user);
    },
    // Raw(LOWER(email) = :email) in create() is evaluated here as a lowercase compare.
    findOneBy: (where: Record<string, unknown>) =>
      Promise.resolve(
        users.find((u) =>
          typeof where.email === 'object' && where.email
            ? u.email.toLowerCase() ===
              (where.email as { objectLiteralParameters: { email: string } })
                .objectLiteralParameters.email
            : matches(u, where),
        ) ?? null,
      ),
  };
  const manager = {
    getRepository: (entity: unknown) =>
      entity === InvitationEntity ? invitationsRepo : usersRepo,
    transaction: (fn: (m: EntityManager) => unknown) => fn(manager as never),
  };
  Object.assign(invitationsRepo, { manager });
  Object.assign(usersRepo, { manager });

  const config = new ConfigService({
    JWT_SECRET: randomBytes(32).toString('base64'),
    FRONTEND_BASE_URL: 'https://app.test/',
  });
  const invitationsService = new InvitationsService(
    invitationsRepo as unknown as Repository<InvitationEntity>,
    usersRepo as unknown as Repository<UserEntity>,
    config,
  );
  const authService = new AuthService(
    usersRepo as unknown as Repository<UserEntity>,
    {} as Repository<AuthTokenEntity>,
    new JwtService(config),
    {} as ResendEmailService,
    config,
    invitationsService,
  );
  return { invitations, users, invitationsService, authService };
}

const tokenOf = (link: string) => new URL(link).searchParams.get('token')!;

const registration = (invitationToken: string, email = 'nueva@test.com') => ({
  invitationToken,
  email,
  username: 'nueva',
  password: 'secret123',
});

describe('InvitationsService', () => {
  it('creates a pending invitation and returns a single-use link', async () => {
    const { invitations, invitationsService } = setup();

    const result = await invitationsService.create(admin, {
      email: ' Nueva@Test.com ',
    });

    expect(result.invitationLink).toMatch(
      /^https:\/\/app\.test\/register\?token=/,
    );
    expect(result.invitation).toMatchObject({
      email: 'nueva@test.com',
      status: 'PENDING',
    });
    expect(invitations[0].tokenHash).toBe(
      sha256Hex(tokenOf(result.invitationLink)),
    );
    expect(invitations[0].createdByUserId).toBe('admin-id');
  });

  it('revokes the previous pending invitation of the same email', async () => {
    const { invitations, invitationsService } = setup();
    const first = await invitationsService.create(admin, {
      email: 'a@test.com',
    });
    await invitationsService.create(admin, { email: 'a@test.com' });

    expect(invitations.map((i) => invitationStatus(i))).toEqual([
      'REVOKED',
      'PENDING',
    ]);
    await expect(
      invitationsService.preview(tokenOf(first.invitationLink)),
    ).rejects.toThrow(INVITATION_INVALID_MESSAGE);
  });

  it('rejects an email that already belongs to a user', async () => {
    const { users, invitationsService } = setup();
    users.push(Object.assign(new UserEntity(), { email: 'Ya@Test.com' }));

    await expect(
      invitationsService.create(admin, { email: 'ya@test.com' }),
    ).rejects.toThrow('Email already exists');
  });

  it('previews a pending invitation and rejects expired ones', async () => {
    const { invitations, invitationsService } = setup();
    const { invitationLink } = await invitationsService.create(admin, {
      email: 'p@test.com',
    });
    const token = tokenOf(invitationLink);

    await expect(invitationsService.preview(token)).resolves.toMatchObject({
      email: 'p@test.com',
    });
    invitations[0].expiresAt = new Date(Date.now() - 1000);
    await expect(invitationsService.preview(token)).rejects.toThrow(
      INVITATION_INVALID_MESSAGE,
    );
    await expect(invitationsService.preview('unknown')).rejects.toThrow(
      INVITATION_INVALID_MESSAGE,
    );
  });

  it('revokes pending invitations and refuses used or unknown ones', async () => {
    const { invitations, invitationsService } = setup();
    await invitationsService.create(admin, { email: 'r@test.com' });

    await expect(invitationsService.revoke('inv-1')).resolves.toMatchObject({
      status: 'REVOKED',
    });
    invitations[0].usedAt = new Date();
    await expect(invitationsService.revoke('inv-1')).rejects.toBeInstanceOf(
      AppBadRequestException,
    );
    await expect(invitationsService.revoke('missing')).rejects.toBeInstanceOf(
      AppNotFoundException,
    );
  });

  it('lists invitations with their status', async () => {
    const { invitationsService } = setup();
    await invitationsService.create(admin, { email: 'l@test.com' });

    const list = await invitationsService.findAll();
    expect(list.data).toHaveLength(1);
    expect(list.data[0].status).toBe('PENDING');
  });
});

describe('AuthService.register with invitation', () => {
  it('registers the invited email as verified USER and uses the invitation', async () => {
    const { invitations, users, invitationsService, authService } = setup();
    const { invitationLink } = await invitationsService.create(admin, {
      email: 'nueva@test.com',
    });

    const tokens = await authService.register(
      registration(tokenOf(invitationLink), 'NUEVA@test.com'),
    );

    expect(tokens.accessToken).toBeTruthy();
    expect(users[0]).toMatchObject({
      email: 'nueva@test.com',
      role: Role.USER,
    });
    expect(users[0].emailVerifiedAt).toBeInstanceOf(Date);
    expect(invitationStatus(invitations[0])).toBe('USED');
  });

  it('refuses a second registration with the same link', async () => {
    const { invitationsService, authService } = setup();
    const token = tokenOf(
      (await invitationsService.create(admin, { email: 'nueva@test.com' }))
        .invitationLink,
    );
    await authService.register(registration(token));

    await expect(authService.register(registration(token))).rejects.toThrow(
      INVITATION_INVALID_MESSAGE,
    );
  });

  it('refuses another email and an unknown token', async () => {
    const { invitations, users, invitationsService, authService } = setup();
    const token = tokenOf(
      (await invitationsService.create(admin, { email: 'nueva@test.com' }))
        .invitationLink,
    );

    await expect(
      authService.register(registration(token, 'otra@test.com')),
    ).rejects.toThrow(INVITATION_INVALID_MESSAGE);
    await expect(authService.register(registration('nope'))).rejects.toThrow(
      INVITATION_INVALID_MESSAGE,
    );
    expect(users).toHaveLength(0);
    expect(invitationStatus(invitations[0])).toBe('PENDING');
  });

  it('refuses a taken username without using the invitation', async () => {
    const { invitations, users, invitationsService, authService } = setup();
    users.push(
      Object.assign(new UserEntity(), { username: 'nueva', email: 'x@t.com' }),
    );
    const token = tokenOf(
      (await invitationsService.create(admin, { email: 'nueva@test.com' }))
        .invitationLink,
    );

    await expect(authService.register(registration(token))).rejects.toThrow(
      'Username already exists',
    );
    expect(invitationStatus(invitations[0])).toBe('PENDING');
  });
});
