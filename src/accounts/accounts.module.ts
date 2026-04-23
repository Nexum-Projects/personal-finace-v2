import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '../auth/jwt.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AccountEntity, UserEntity } from '../database/entities';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';

@Module({
  imports: [TypeOrmModule.forFeature([AccountEntity, UserEntity])],
  controllers: [AccountsController],
  providers: [AccountsService, JwtService, JwtAuthGuard],
})
export class AccountsModule {}
