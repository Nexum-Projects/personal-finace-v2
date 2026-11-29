import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InvitationEntity } from '../../database/entities';

export type InvitationStatus = 'PENDING' | 'USED' | 'REVOKED' | 'EXPIRED';

export function invitationStatus(
  invitation: InvitationEntity,
  now = new Date(),
): InvitationStatus {
  if (invitation.usedAt) return 'USED';
  if (invitation.revokedAt) return 'REVOKED';
  if (invitation.expiresAt.getTime() <= now.getTime()) return 'EXPIRED';
  return 'PENDING';
}

export class InvitationResponseDto {
  @ApiProperty({ example: 'a9cbf2b4-6ef7-4b4d-9c31-a30dd5f7ef1b' })
  id!: string;
  @ApiProperty({ example: 'persona@example.com' })
  email!: string;
  @ApiProperty({ enum: ['PENDING', 'USED', 'REVOKED', 'EXPIRED'] })
  status!: InvitationStatus;
  @ApiProperty({ example: '2026-12-02T10:15:00.000Z' })
  expiresAt!: Date;
  @ApiProperty({ example: '2026-11-29T10:15:00.000Z' })
  createdAt!: Date;
  @ApiPropertyOptional({ nullable: true })
  usedAt!: Date | null;
  @ApiPropertyOptional({ nullable: true })
  revokedAt!: Date | null;

  constructor(invitation: InvitationEntity) {
    this.id = invitation.id;
    this.email = invitation.email;
    this.status = invitationStatus(invitation);
    this.expiresAt = invitation.expiresAt;
    this.createdAt = invitation.createdAt;
    this.usedAt = invitation.usedAt;
    this.revokedAt = invitation.revokedAt;
  }
}

export class InvitationLinkResponseDto {
  @ApiProperty({ type: InvitationResponseDto })
  invitation: InvitationResponseDto;
  @ApiProperty({ example: 'https://app.example.com/register?token=k3Jx...' })
  invitationLink: string;

  constructor(invitation: InvitationEntity, invitationLink: string) {
    this.invitation = new InvitationResponseDto(invitation);
    this.invitationLink = invitationLink;
  }
}

export class InvitationPreviewResponseDto {
  @ApiProperty({ example: 'persona@example.com' })
  email: string;
  @ApiProperty({ example: '2026-12-02T10:15:00.000Z' })
  expiresAt: Date;

  constructor(invitation: InvitationEntity) {
    this.email = invitation.email;
    this.expiresAt = invitation.expiresAt;
  }
}
