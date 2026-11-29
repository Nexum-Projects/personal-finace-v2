import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '../auth/jwt.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  AccountEntity,
  CategoryEntity,
  TransactionEntity,
  UserEntity,
} from '../database/entities';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TransactionEntity,
      AccountEntity,
      CategoryEntity,
      UserEntity,
    ]),
  ],
  controllers: [TransactionsController],
  providers: [TransactionsService, JwtService, JwtAuthGuard],
  exports: [TransactionsService],
})
export class TransactionsModule {}
