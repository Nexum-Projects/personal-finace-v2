import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '../database/entities';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtService } from '../auth/jwt.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  controllers: [UsersController],
  providers: [UsersService, JwtService, JwtAuthGuard],
  exports: [UsersService, TypeOrmModule],
})
export class UsersModule {}
