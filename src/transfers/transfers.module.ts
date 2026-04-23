import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '../auth/jwt.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AccountEntity, TransferEntity, UserEntity } from '../database/entities';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';

@Module({
  imports: [TypeOrmModule.forFeature([TransferEntity, AccountEntity, UserEntity])],
  controllers: [TransfersController],
  providers: [TransfersService, JwtService, JwtAuthGuard],
})
export class TransfersModule {}
