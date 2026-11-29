import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Raw, Repository } from 'typeorm';
import { AppBadRequestException } from '../common/exceptions/bad-request.exception';
import { AppNotFoundException } from '../common/exceptions/not-found.exception';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { ListResponseDto } from '../common/responses/list-response.dto';
import { InvitationEntity, UserEntity } from '../database/entities';
import { CreateInvitationRequestDto } from './dto/create-invitation-request.dto';
import {
  InvitationLinkResponseDto,
  InvitationPreviewResponseDto,
  InvitationResponseDto,
  invitationStatus,
} from './dto/invitation-response.dto';
import { generateUrlSafeToken, sha256Hex } from './token.util';

export const INVITATION_INVALID_MESSAGE = 'Invitation is invalid';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class InvitationsService {
  constructor(
    @InjectRepository(InvitationEntity)
    private readonly invitationsRepository: Repository<InvitationEntity>,
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    private readonly configService: ConfigService,
  ) {}

  async create(
    requester: AuthenticatedUser,
    request: CreateInvitationRequestDto,
  ): Promise<InvitationLinkResponseDto> {
    const email = normalizeEmail(request.email);
    const existingUser = await this.usersRepository.findOneBy({
      email: Raw((column) => `LOWER(${column}) = :email`, { email }),
    });
    if (existingUser) {
      throw new Error(`Email already exists: ${email}`);
    }

    // Only the latest link for an email is valid.
    await this.invitationsRepository.update(
      { email, usedAt: IsNull(), revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    const rawToken = generateUrlSafeToken(32);
    const minutes = Number(
      this.configService.get<string>('INVITATION_EXPIRATION_MINUTES') ?? 4320,
    );
    const invitation = await this.invitationsRepository.save(
      this.invitationsRepository.create({
        email,
        tokenHash: sha256Hex(rawToken),
        expiresAt: new Date(Date.now() + minutes * 60 * 1000),
        createdByUserId: requester.id,
        usedAt: null,
        revokedAt: null,
      }),
    );

    return new InvitationLinkResponseDto(invitation, this.buildLink(rawToken));
  }

  async findAll(): Promise<ListResponseDto<InvitationResponseDto>> {
    const invitations = await this.invitationsRepository.find({
      order: { createdAt: 'DESC' },
    });
    return new ListResponseDto(
      invitations.map((invitation) => new InvitationResponseDto(invitation)),
    );
  }

  async revoke(invitationId: string): Promise<InvitationResponseDto> {
    const invitation = await this.invitationsRepository.findOneBy({
      id: invitationId,
    });
    if (!invitation) {
      throw new AppNotFoundException(
        `Invitation not found with ID: ${invitationId}`,
      );
    }
    if (invitation.usedAt) {
      throw new AppBadRequestException('Invitation is already used');
    }
    if (!invitation.revokedAt) {
      invitation.revokedAt = new Date();
      await this.invitationsRepository.save(invitation);
    }
    return new InvitationResponseDto(invitation);
  }

  async preview(rawToken: string): Promise<InvitationPreviewResponseDto> {
    const invitation = await this.findPending(
      this.invitationsRepository.manager,
      rawToken,
    );
    return new InvitationPreviewResponseDto(invitation);
  }

  /**
   * Pending invitation for the raw token, or throws. With `lock`, the row stays
   * locked until the surrounding transaction commits, so a token registers one user.
   */
  async findPending(
    manager: EntityManager,
    rawToken: string,
    lock = false,
  ): Promise<InvitationEntity> {
    const invitation = await manager.getRepository(InvitationEntity).findOne({
      where: { tokenHash: sha256Hex(rawToken) },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!invitation || invitationStatus(invitation) !== 'PENDING') {
      throw new Error(INVITATION_INVALID_MESSAGE);
    }
    return invitation;
  }

  private buildLink(rawToken: string): string {
    const base = (
      this.configService.get<string>('FRONTEND_BASE_URL') ??
      'http://localhost:3000'
    ).trim();
    let path = (
      this.configService.get<string>('INVITATION_PATH') ?? '/register'
    ).trim();
    if (!path.startsWith('/')) {
      path = `/${path}`;
    }
    return `${base.replace(/\/+$/, '')}${path}?token=${rawToken}`;
  }
}
