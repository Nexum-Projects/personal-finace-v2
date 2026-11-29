import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  AuthTokenEntity,
  InvitationEntity,
  UserEntity,
} from '../database/entities';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { InvitationsController } from './invitations.controller';
import { InvitationsService } from './invitations.service';
import { JwtService } from './jwt.service';
import { ResendEmailService } from './resend-email.service';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([UserEntity, AuthTokenEntity, InvitationEntity]),
  ],
  controllers: [AuthController, InvitationsController],
  providers: [
    AuthService,
    InvitationsService,
    JwtService,
    ResendEmailService,
    JwtAuthGuard,
  ],
  exports: [AuthService, JwtService],
})
export class AuthModule {}
