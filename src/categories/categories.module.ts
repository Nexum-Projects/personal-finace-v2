import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '../auth/jwt.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CategoryEntity, UserEntity } from '../database/entities';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';

@Module({
  imports: [TypeOrmModule.forFeature([CategoryEntity, UserEntity])],
  controllers: [CategoriesController],
  providers: [CategoriesService, JwtService, JwtAuthGuard],
})
export class CategoriesModule {}
